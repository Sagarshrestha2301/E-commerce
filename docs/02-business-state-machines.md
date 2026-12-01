# 02 --- Order, Payment and Inventory State Machines

**Project:** Single-brand fashion e-commerce platform for Nepal\
**Document status:** Draft for review --- Version 0.1\
**Depends on:** `01-database-design.md`\
**Architecture:** Next.js modular monolith, TypeScript, PostgreSQL

------------------------------------------------------------------------

## 1. Purpose

This document defines the lifecycle rules for orders, payments,
inventory reservations, shipments, returns, exchanges and refunds.

It is intended to become the authoritative reference for: - Allowed and
forbidden state transitions. - Which actor or system may trigger each
transition. - Preconditions and side effects. - Inventory and financial
invariants. - Timeout and retry behavior. - Audit and event-history
requirements. - Critical test scenarios.

The system must not treat a status field as a substitute for business
logic. Every transition must pass through a domain service that
validates the current state, actor permissions, preconditions and side
effects inside an appropriate database transaction.

## 2. Confirmed business rules

1.  Guests can browse and add items to cart, but must authenticate
    before checkout.
2.  Stock is reserved when the checkout order is created.
3.  Unpaid online orders have a configurable reservation expiry.
4.  Unconfirmed COD orders have a configurable confirmation expiry and
    release reserved stock if they expire.
5.  COD customer confirmation is required before dispatch.
6.  COD, eSewa and Khalti are supported at launch.
7.  Full and partial refunds are supported.
8.  Online refunds go to the original payment method where supported;
    COD refunds are sent by bank transfer.
9.  Customer cancellation is allowed until courier handover.
10. Courier selection is manual at launch: Pathao or Nepal Can Move,
    subject to serviceability.
11. Delivery failures may be followed by another attempt after staff
    contact the customer.
12. Voluntary size exchange is requested within three days of delivery;
    the store pays delivery to the customer for the exchange.
13. Returned goods are inspected before being restocked.
14. Reviews are limited to verified purchasers.
15. Customer-facing order statuses remain simpler than internal
    operational statuses.

## 3. State-machine design principles

### 3.1 Independent state machines

Maintain independent state for: - Order - Payment - Payment attempt -
Inventory reservation - Shipment - Delivery attempt - Return
request/item - Refund - COD settlement

Do not encode all these states in `orders.status`.

### 3.2 State transitions are commands

A transition is not an arbitrary update such as
`UPDATE orders SET status = 'shipped'`. It is a domain command such as
`handoverOrderToCourier`, which validates all relevant invariants and
performs related writes atomically.

### 3.3 Append-only history

For significant transitions, write an event/history record in the same
transaction as the state change. History should include: -
Aggregate/resource identifier. - Previous state and new state. - Actor
(`customer`, `staff`, `system`, or `provider`). - Reason or transition
metadata. - Timestamp. - Request/correlation identifier where available.

Do not overwrite history to make the current state appear different.

### 3.4 Idempotency

Commands that may be retried must be idempotent or protected by an
idempotency key. This includes: - Checkout creation. - Payment
initiation. - Provider callbacks. - Reservation expiry. - Courier
handover recording. - Refund initiation and provider result
processing. - COD settlement reconciliation.

### 3.5 Timeouts use server-side time

Use the database/server clock, not a browser clock. Expiry processing
must run in a reliable scheduled worker or job mechanism. A Next.js
route handler is not a continuously running worker.

------------------------------------------------------------------------

# Part A --- Order lifecycle

## 4. Order states

Recommended internal order states:

  -----------------------------------------------------------------------
  State                               Meaning
  ----------------------------------- -----------------------------------
  `pending`                           Order created; required
                                      confirmation/payment conditions are
                                      not yet complete

  `confirmed`                         Order accepted and eligible to
                                      enter fulfillment

  `processing`                        Staff is preparing the order

  `packed`                            Items have been picked and packed

  `ready_for_dispatch`                Order is ready for courier handover

  `shipped`                           Courier has physically accepted the
                                      parcel

  `delivered`                         Delivery is confirmed

  `completed`                         Post-delivery operational process
                                      is complete

  `delivery_failed`                   A delivery attempt failed; another
                                      attempt or return-to-sender
                                      decision is pending

  `cancelled`                         Order cancelled before courier
                                      handover

  `returned`                          A return outcome has been completed
                                      and recorded
  -----------------------------------------------------------------------

`returned` is an order-level summary state, not a replacement for the
return-request and refund states. An order can contain only some
returned items, so partial returns must be represented at item level.

### 4.1 Order transition diagram

``` mermaid
stateDiagram-v2
    [*] --> pending: checkout creates order
    pending --> confirmed: payment accepted or COD confirmed
    pending --> cancelled: customer/staff cancellation
    pending --> cancelled: reservation/payment expiry

    confirmed --> processing: staff starts fulfillment
    confirmed --> cancelled: permitted cancellation
    processing --> packed: items packed
    processing --> cancelled: permitted cancellation
    packed --> ready_for_dispatch: dispatch checks passed
    packed --> cancelled: permitted cancellation
    ready_for_dispatch --> shipped: courier handover recorded

    shipped --> delivered: delivery confirmed
    shipped --> delivery_failed: delivery attempt failed
    delivery_failed --> shipped: retry accepted / back in transit
    delivery_failed --> returned: parcel returned to merchant

    delivered --> completed: post-delivery completion rule
    delivered --> returned: full order return completed
    completed --> returned: eligible full return completed

    cancelled --> [*]
    returned --> [*]
    completed --> [*]
```

The diagram is a conceptual overview. Item-level partial returns do not
necessarily change the whole order's state to `returned`.

### 4.2 Allowed transition rules

  -------------------------------------------------------------------------------------------------------------
  From                   To                     Actor                   Preconditions        Required side
                                                                                             effects
  ---------------------- ---------------------- ----------------------- -------------------- ------------------
  none                   `pending`              system/customer         Authenticated        Create order and
                                                                        checkout; valid      snapshots, reserve
                                                                        cart; all stock can  stock, create
                                                                        be reserved          payment record,
                                                                                             write initial
                                                                                             history

  `pending`              `confirmed`            system/staff            Online payment       Record
                                                                        accepted, or COD     confirmation
                                                                        customer             time/history
                                                                        confirmation         
                                                                        received and order   
                                                                        passes checks        

  `pending`              `cancelled`            customer/staff/system   No courier handover; Release active
                                                                        cancellation         reservations;
                                                                        reason/expiry        cancel/expire
                                                                        recorded             pending payment
                                                                                             attempt as
                                                                                             appropriate

  `confirmed`            `processing`           staff                   Staff has            Record fulfillment
                                                                        permission; order is start
                                                                        not cancelled        

  `processing`           `packed`               staff                   Required items       Record packing
                                                                        picked; SKU/quantity completion
                                                                        checks pass          

  `packed`               `ready_for_dispatch`   staff                   Parcel and address   Record dispatch
                                                                        validated;           readiness
                                                                        payment/COD          
                                                                        requirements         
                                                                        satisfied            

  `ready_for_dispatch`   `shipped`              staff/system            Courier physically   Consume
                                                                        receives parcel;     reservation,
                                                                        handover             decrement on-hand
                                                                        evidence/reference   stock, create
                                                                        recorded             stock movement,
                                                                                             set handover time,
                                                                                             update shipment

  `shipped`              `delivered`            staff/provider          Delivery             Record delivery
                                                                        confirmation is      time/event; begin
                                                                        credible and linked  exchange
                                                                        to shipment          eligibility window

  `shipped`              `delivery_failed`      staff/provider          Failed attempt event Record attempt and
                                                                        recorded             failure reason;
                                                                                             alert staff

  `delivery_failed`      `shipped`              staff/provider          Retry/resumption     Record new
                                                                        confirmed            attempt/event

  `delivery_failed`      `returned`             staff/provider          Parcel physically    Record
                                                                        returned to merchant return-to-sender
                                                                        and checked in       outcome; reconcile
                                                                                             stock and
                                                                                             payment/COD
                                                                                             implications

  `delivered`            `completed`            system/staff            Operational          Close normal
                                                                        completion rule      fulfillment
                                                                        satisfied            workflow; retain
                                                                                             return eligibility
                                                                                             independently

  delivered/completed    `returned`             system/staff            Full-order return is Update order
                                                                        received and         summary only after
                                                                        finalized            all relevant item
                                                                                             outcomes are
                                                                                             finalized
  -------------------------------------------------------------------------------------------------------------

### 4.3 Cancellation rule

Customer cancellation is allowed until the parcel is handed to the
courier.

-   Before handover: customer may request cancellation through the
    account; system validates current state and processes cancellation.
-   At/after handover: self-service cancellation is disabled. Customer
    must use the return/support process.
-   Staff may record exceptional corrections, but must not bypass audit
    history or inventory/payment reconciliation.
-   If payment has already been captured, cancellation creates a refund
    workflow; it does not mark money as refunded immediately.
-   If a COD order is cancelled before handover, release stock and stop
    COD collection.
-   A cancellation racing with courier handover must be serialized.
    Exactly one operation wins; the losing operation receives a conflict
    response and the staff/customer sees the authoritative state.

### 4.4 Customer-facing status mapping

Keep customer-facing statuses simple:

  -----------------------------------------------------------------------
  Internal state(s)                   Customer-facing status
  ----------------------------------- -----------------------------------
  `pending`                           Pending

  `confirmed`, `processing`,          Confirmed
  `packed`, `ready_for_dispatch`      

  `shipped`, `delivery_failed`        Shipped (with delivery-attempt
                                      detail if useful)

  `delivered`, `completed`            Delivered

  `cancelled`                         Cancelled

  return request/refund states        Separate return/refund status and
                                      timeline
  -----------------------------------------------------------------------

Do not expose internal staff notes, fraud/risk flags, raw provider
payloads or private operational details.

------------------------------------------------------------------------

# Part B --- Payment lifecycle

## 5. Payment model

Payment and order state are independent.

An order represents the customer's purchase. A payment represents the
obligation and method used to pay. A payment attempt represents one
attempt to complete an online payment. A refund represents money being
returned after a successful payment or COD collection.

Supported methods: - `cod` - `esewa` - `khalti`

### 5.1 Payment states

Recommended payment states:

  -----------------------------------------------------------------------
  State                               Meaning
  ----------------------------------- -----------------------------------
  `pending`                           Payment obligation created but not
                                      successfully paid

  `authorized`                        Provider has authorized but not
                                      captured, if that flow applies

  `paid`                              Amount has been verified as
                                      successfully paid/collected

  `partially_refunded`                Some, but not all, refundable
                                      amount has been refunded

  `refunded`                          Entire refundable amount has been
                                      refunded

  `failed`                            Payment attempt/obligation has
                                      failed and is no longer active

  `expired`                           Payment window expired

  `cancelled`                         Payment obligation cancelled due to
                                      order cancellation or another valid
                                      reason
  -----------------------------------------------------------------------

Do not use `paid` for a COD order merely because the customer confirmed
it. COD confirmation means the customer intends to pay on delivery;
actual collection is recorded separately.

### 5.2 Online payment-attempt states

Each eSewa/Khalti attempt uses:

-   `initiated`
-   `pending`
-   `succeeded`
-   `failed`
-   `cancelled`
-   `expired`

A payment can have multiple failed attempts and a later successful
attempt. There must not be multiple successful captures for the same
order unless the business explicitly supports split payments, which is
not part of the initial scope.

### 5.3 Online payment diagram

``` mermaid
stateDiagram-v2
    [*] --> pending: payment obligation created
    pending --> authorized: provider authorization verified
    pending --> paid: provider success verified
    pending --> failed: definitive failure
    pending --> expired: payment deadline passed
    pending --> cancelled: order cancelled

    authorized --> paid: capture verified
    authorized --> failed: authorization/capture failure
    authorized --> cancelled: valid cancellation/void

    paid --> partially_refunded: partial refund completed
    paid --> refunded: full refund completed
    partially_refunded --> partially_refunded: another partial refund completed
    partially_refunded --> refunded: remaining refund completed

    failed --> [*]
    expired --> [*]
    cancelled --> [*]
    refunded --> [*]
```

`authorized` is optional and should only be used if the selected
provider's actual payment flow has a separate authorization/capture
step. If not, omit it from the implementation.

### 5.4 Payment transition rules

  -------------------------------------------------------------------------------------------
  From                          To                     Trigger           Validation
  ----------------------------- ---------------------- ----------------- --------------------
  none                          `pending`              Checkout creates  Amount/currency
                                                       payment           match
                                                                         server-calculated
                                                                         order total

  `pending`                     `paid`                 Provider          Verify
                                                       verification      signature/status,
                                                                         provider
                                                                         transaction, order,
                                                                         amount, currency and
                                                                         expected reference

  `pending`                     `failed`               Provider          Store provider
                                                       definitive        response/event; do
                                                       failure           not infer failure
                                                                         from a browser
                                                                         redirect alone

  `pending`                     `expired`              Payment expiry    Payment deadline
                                                       worker            passed; no verified
                                                                         success exists

  `pending`                     `cancelled`            Order             No successful
                                                       cancellation      capture; cancel
                                                                         outstanding attempts
                                                                         where possible

  `paid`                        `partially_refunded`   Refund completion Cumulative completed
                                                                         refunds are greater
                                                                         than zero and less
                                                                         than
                                                                         captured/collected
                                                                         amount

  `paid`/`partially_refunded`   `refunded`             Refund completion Cumulative completed
                                                                         refunds equal
                                                                         refundable amount
  -------------------------------------------------------------------------------------------

### 5.5 Provider callback requirements

The browser's success URL is not proof of payment.

For every callback/webhook or server-to-server verification: 1.
Authenticate/verify the provider message according to the provider's
current documentation. 2. Identify the provider transaction and
corresponding local payment attempt. 3. Verify expected order/reference,
amount and currency. 4. Verify the provider's authoritative transaction
status. 5. Store the raw event securely, with secrets and unnecessary
personal data redacted where appropriate. 6. Enforce
uniqueness/idempotency for provider event and transaction identifiers.
7. Lock payment/attempt rows and apply the state transition once. 8.
Record the result and return the response required by the provider.

If a callback is duplicated, the endpoint should acknowledge it safely
without applying the financial side effect twice. If the callback
conflicts with existing state, flag it for reconciliation rather than
forcing an unsafe transition.

### 5.6 Retry and late-success behavior

-   A new online attempt may be created after a previous attempt
    definitively failed or expired, while the order and reservation
    remain valid.
-   Reuse the same payment obligation when appropriate; create a new
    `payment_attempt`.
-   If a provider reports success after the order reservation expired or
    the order was cancelled, do not silently confirm/dispatch the order.
    Record the successful financial event and trigger a controlled
    exception workflow: reconcile, attempt void/refund, or request staff
    review.
-   If two attempts both report success, treat the second as a
    duplicate/overpayment incident. Never silently ignore the money or
    fulfill twice.
-   Payment initiation must use an idempotency key to avoid creating
    duplicate provider sessions for a retried API request.

------------------------------------------------------------------------

## 6. COD lifecycle

COD confirmation and COD collection are different events.

### 6.1 COD states

Recommended COD operational states:

-   `awaiting_customer_confirmation`
-   `confirmed`
-   `awaiting_collection`
-   `collected`
-   `settlement_pending`
-   `settled`
-   `failed_collection`
-   `cancelled`

The COD payment record may remain `pending` until the courier/customer
collection is confirmed. Once the customer pays the courier, mark the
payment `paid` only when collection evidence is recorded. Courier
remittance to the store is tracked separately by `cod_settlements`.

### 6.2 COD diagram

``` mermaid
stateDiagram-v2
    [*] --> awaiting_customer_confirmation: COD order created
    awaiting_customer_confirmation --> confirmed: customer confirms
    awaiting_customer_confirmation --> cancelled: customer declines / timeout
    confirmed --> awaiting_collection: order dispatched
    awaiting_collection --> collected: courier confirms cash collected
    awaiting_collection --> failed_collection: customer unavailable/refuses
    failed_collection --> awaiting_collection: retry arranged
    failed_collection --> cancelled: order returned/cancelled
    collected --> settlement_pending: courier remittance expected
    settlement_pending --> settled: funds reconciled
    settled --> [*]
    cancelled --> [*]
```

### 6.3 COD rules

-   Send the customer a confirmation request after COD checkout.
-   Confirmation must be tied to the order and expire after a
    configurable period.
-   Do not dispatch an unconfirmed COD order.
-   If confirmation expires, cancel the order and release active
    reservations.
-   If the customer confirms, retain the reservation until the normal
    order/dispatch lifecycle or a separate configured fulfillment
    expiry.
-   At delivery, record collection amount, date/time and courier
    evidence.
-   If collection is partial or disputed, create an exception requiring
    staff reconciliation; do not mark the payment fully paid.
-   Reconcile courier remittance independently from the customer's cash
    payment.
-   A COD refund is a bank-transfer workflow and must record
    recipient/bank verification and transfer reference. Sensitive bank
    details must be protected and access restricted.

------------------------------------------------------------------------

# Part C --- Inventory lifecycle

## 7. Inventory quantities and invariants

Inventory is tracked per product variant.

For each variant:

`available_qty = on_hand_qty - reserved_qty`

Required invariants: 1. `on_hand_qty >= 0` 2. `reserved_qty >= 0` 3.
`reserved_qty <= on_hand_qty` 4. Available stock is never negative. 5.
Every manual stock adjustment has an actor, reason and stock movement.
6. Every reservation belongs to an order and variant. 7. A reservation
can be consumed, released or expired only once. 8. A returned item is
not added back to available stock until inspection determines it is
resellable. 9. A damaged/defective item is recorded separately and is
not made available for sale.

### 7.1 Reservation states

-   `active`
-   `consumed`
-   `released`
-   `expired`

### 7.2 Reservation diagram

``` mermaid
stateDiagram-v2
    [*] --> active: checkout reserves stock
    active --> consumed: courier handover / sale commitment
    active --> released: valid cancellation
    active --> expired: configured expiry reached
    consumed --> [*]
    released --> [*]
    expired --> [*]
```

### 7.3 Reservation transition rules

  -----------------------------------------------------------------------
  From              To                Trigger           Inventory effect
  ----------------- ----------------- ----------------- -----------------
  none              `active`          Checkout          Increase
                                                        `reserved_qty` by
                                                        reservation
                                                        quantity

  `active`          `consumed`        Confirmed courier Decrease
                                      handover/sale     `reserved_qty`
                                      commitment        and `on_hand_qty`
                                                        by quantity

  `active`          `released`        Valid             Decrease
                                      cancellation or   `reserved_qty`
                                      other permitted   only
                                      release           

  `active`          `expired`         Reservation       Decrease
                                      worker after      `reserved_qty`
                                      expiry            only
  -----------------------------------------------------------------------

All inventory changes must occur in the same transaction as the
reservation state transition. Use a conditional update or row lock to
prevent double release/consumption.

### 7.4 Checkout concurrency

For a request to reserve quantity `q` of variant `v`, the database must
atomically ensure:

`on_hand_qty - reserved_qty >= q`

Then increment `reserved_qty` by `q`.

For multiple variants: - Lock/update variants in a deterministic order
to reduce deadlocks. - Reserve all lines in one transaction. - Roll back
the whole checkout if any line cannot be reserved. - Use an idempotency
key so a retried checkout does not create a second order/reservation. -
Apply a maximum quantity per line/order to reduce abuse.

### 7.5 Stock movement rules

Stock movement types include: - Purchase receipt - Sale - Customer
return - Damage - Loss - Adjustment - Exchange out - Exchange in

`stock_movements` is an immutable audit ledger of physical on-hand
changes. Reservation changes affect `reserved_qty` and reservation
records; they do not themselves represent physical stock movement.

Admin adjustments must require: - Permission such as
`inventory.adjust`. - Variant. - Signed quantity delta. - Reason. -
Actor and timestamp. - Before/after stock values or enough ledger data
to reconstruct the adjustment.

Do not allow staff to edit stock quantities without a movement record.

### 7.6 Return inspection and restocking

After returned goods are physically received: - `resellable`: add
inspected quantity to on-hand inventory and record a customer-return
stock movement. - `damaged` or `defective`: do not increase sellable
on-hand stock; record the disposition in the return item and, if a
separate damaged-stock ledger is introduced, move it there. - `unknown`:
keep out of available stock until inspection is complete.

Never restock solely because a return request was approved or a parcel
was marked as sent by the customer.

------------------------------------------------------------------------

# Part D --- Shipment and delivery lifecycle

## 8. Shipment states

Recommended shipment states:

-   `not_booked`
-   `booking_pending`
-   `booked`
-   `picked_up`
-   `in_transit`
-   `out_for_delivery`
-   `delivered`
-   `delivery_failed`
-   `return_to_sender`
-   `returned_to_merchant`
-   `cancelled`

The initial booking method is manual. Staff records booking and tracking
details. Future courier APIs must map provider-specific events into
these normalized internal states.

### 8.1 Shipment diagram

``` mermaid
stateDiagram-v2
    [*] --> not_booked
    not_booked --> booking_pending: staff starts booking
    booking_pending --> booked: booking reference recorded
    booking_pending --> not_booked: booking failed/cancelled
    booked --> picked_up: courier collects parcel
    picked_up --> in_transit: courier scan
    in_transit --> out_for_delivery: delivery route begins
    out_for_delivery --> delivered: successful delivery
    out_for_delivery --> delivery_failed: failed attempt
    delivery_failed --> in_transit: retry accepted
    delivery_failed --> return_to_sender: no further attempt
    return_to_sender --> returned_to_merchant: parcel received by store
    booked --> cancelled: courier booking cancelled before pickup
```

### 8.2 Shipment rules

-   One order may have one shipment initially; the data model may
    support multiple shipments if split fulfillment is introduced later.
-   Do not mark the order `shipped` until physical courier handover is
    recorded.
-   Courier booking alone does not consume inventory.
-   At handover, consume the stock reservation and decrement on-hand
    stock according to the approved stock-recognition rule.
-   Every provider/manual status update is stored as a shipment event.
-   Keep raw provider event data only where needed for troubleshooting,
    and protect it.
-   Delivery attempts require attempt number, timestamp and outcome.
-   A failed attempt does not automatically cancel the order.
-   Staff contacts the customer and decides whether to retry or return
    to sender.
-   On return to merchant, inspect the parcel and reconcile the goods.
    Returned-to-sender goods are not automatically restocked as
    sellable.

------------------------------------------------------------------------

# Part E --- Returns, exchanges and refunds

## 9. Return request lifecycle

Return request states:

-   `requested`
-   `under_review`
-   `approved`
-   `rejected`
-   `awaiting_item`
-   `received`
-   `inspected`
-   `exchange_processing`
-   `refund_processing`
-   `completed`
-   `cancelled`

### 9.1 Return diagram

``` mermaid
stateDiagram-v2
    [*] --> requested: customer submits request
    requested --> under_review: staff begins review
    under_review --> approved: eligibility accepted
    under_review --> rejected: eligibility declined
    approved --> awaiting_item: return/exchange instructions sent
    awaiting_item --> received: goods received by store
    received --> inspected: inspection completed
    inspected --> exchange_processing: exchange approved and item resellability recorded
    inspected --> refund_processing: refund approved
    exchange_processing --> completed: replacement dispatched/fulfilled
    refund_processing --> completed: refund workflow completed
    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
```

### 9.2 Return eligibility

For the voluntary size-exchange policy: - Request must be submitted
within three days from the recorded delivery timestamp. - Order item
must belong to the authenticated customer and order must be delivered. -
Quantity requested cannot exceed quantity purchased minus quantities
already returned/exchanged. - Product must meet the published store
return/exchange conditions. - Staff must review and record a reason for
approval/rejection. - Store covers delivery cost to the customer for an
approved voluntary size exchange.

This three-day voluntary policy must not be used to deny a consumer a
remedy that is mandatory under applicable Nepalese law. Defective,
incorrect, counterfeit or otherwise legally protected cases may have
different eligibility and remedy rules. Obtain local legal review before
publishing the policy.

### 9.3 Partial returns

A customer may return only some items or quantities from an order.
Therefore: - Return eligibility and quantity are evaluated per
`order_item`. - Multiple return requests may exist for one order if
policy permits. - The sum of previously returned/exchanged quantities
plus the new request must not exceed purchased quantity. - An order
should not be marked wholly `returned` when only one line or part of a
line is returned. - Refund amount is calculated from the actual
refundable line value and approved adjustments, not from the original
order total blindly.

### 9.4 Exchange workflow

Recommended initial exchange process: 1. Customer selects order item,
quantity and requested replacement size/variant. 2. Staff checks
eligibility and replacement availability. 3. Staff approves or rejects.
4. Customer sends/returns the original item. 5. Store receives and
inspects the original item. 6. If eligible, reserve replacement variant
stock. 7. Create a linked replacement fulfillment record/order
(implementation choice to finalize before API design). 8. Dispatch
replacement with delivery fee paid by the store. 9. Mark exchange
complete only after the replacement fulfillment reaches the defined
completion point.

**Open modeling decision:** The database draft has return request
records but does not yet define the full linked replacement-order
schema. Before implementation, decide whether exchange creates a
zero-value replacement order linked to the original order or a dedicated
exchange fulfillment entity. The preferred approach is a linked
replacement order with explicit reason and financial linkage so stock
and courier history remain auditable.

## 10. Refund lifecycle

Refund states:

-   `pending`
-   `processing`
-   `completed`
-   `failed`
-   `cancelled`

### 10.1 Refund diagram

``` mermaid
stateDiagram-v2
    [*] --> pending: refund approved/created
    pending --> processing: provider/bank process initiated
    processing --> completed: success confirmed
    processing --> failed: definitive failure
    failed --> pending: retry/re-initiate after review
    pending --> cancelled: refund withdrawn before processing
    completed --> [*]
    cancelled --> [*]
```

### 10.2 Refund rules

-   A refund must reference the payment/collection it reverses.
-   Full and partial refunds are supported.
-   A refund amount must be positive.
-   Cumulative completed plus pending/processing refunds must not exceed
    the captured/collected refundable amount.
-   Lock the payment record while validating and creating a refund to
    prevent concurrent over-refunds.
-   Online refund: use original payment method where provider supports
    it; record provider refund ID and result.
-   COD refund: use bank transfer; record verified destination and bank
    transfer reference. Restrict visibility of bank details.
-   A refund request is not a completed refund. Only mark completed
    after authoritative provider/bank confirmation.
-   A failed refund must remain visible for staff action and
    reconciliation.
-   Do not change order status to `refunded` as a substitute for
    payment/refund state. Expose refund status separately.

### 10.3 Refund amount calculation

Refund calculation must be deterministic and documented: - Start with
the amount paid/collected for the relevant items. - Apply item-level
discounts proportionally or according to the documented discount
allocation method. - Determine whether delivery fees are refundable
based on reason and policy/law. - Account for previous partial
refunds. - Avoid refunding amounts that were never captured/collected. -
Record the calculation breakdown for audit.

The final allocation rules must be agreed with the business owner and
accountant before production.

------------------------------------------------------------------------

# Part F --- Cross-domain invariants and failure handling

## 11. Critical invariants

### 11.1 Order

-   No order is created without an authenticated customer.
-   No order is confirmed for online payment until provider success is
    verified.
-   No COD order is dispatched before customer confirmation.
-   No customer cancellation is accepted after courier handover.
-   No invalid order transition is accepted, even if the caller is an
    admin UI.
-   Order totals are calculated by the server.

### 11.2 Payment

-   Browser redirects never establish payment success by themselves.
-   Provider and transaction identity, order reference, amount and
    currency must match.
-   Duplicate provider events cannot duplicate a financial state
    transition.
-   A second successful capture must be flagged as overpayment/duplicate
    capture.
-   Refunds cannot exceed the captured/collected refundable balance.
-   Payment state and COD settlement state remain distinct.

### 11.3 Inventory

-   Available stock cannot become negative.
-   Checkout reserves all requested variants atomically.
-   Reservation release/expiry/consumption occurs once.
-   Cancellation before handover releases reservation.
-   Handover consumes reservation and reduces on-hand stock according to
    the approved policy.
-   Returned goods require inspection before restocking.

### 11.4 Delivery and after-sales

-   Shipment cannot be marked delivered without an event/evidence
    record.
-   A delivery failure does not automatically imply cancellation.
-   A return request cannot reference another customer's order.
-   Return quantity cannot exceed eligible purchased quantity.
-   Exchange replacement stock must be reserved independently.
-   Refund completion requires provider/bank confirmation.

## 12. Race conditions and how to handle them

  -----------------------------------------------------------------------
  Race/failure                        Required handling
  ----------------------------------- -----------------------------------
  Two customers checkout the last     Atomic inventory update/row lock;
  unit                                only one reservation succeeds

  Customer retries checkout after     Idempotency key returns original
  timeout                             order result

  COD confirmation arrives at expiry  Serialize confirmation and expiry;
  boundary                            only one transition wins

  Payment success arrives after       Record success, flag exception,
  reservation expiry                  reconcile/refund; do not dispatch
                                      without stock

  Duplicate payment callback          Unique provider event/transaction
                                      key and idempotent processing

  Two staff attempt cancellation and  Lock order/shipment/inventory
  handover                            records; one transition wins

  Two admins issue refunds            Lock payment row and validate
  concurrently                        aggregate refundable balance

  Reservation worker runs twice       State check and transactional
                                      decrement; second run is a no-op

  Courier sends events out of order   Preserve raw event time and receipt
                                      time; apply only valid normalized
                                      transitions

  Return inspection is repeated       Idempotent inspection/stock
                                      disposition command; no duplicate
                                      stock movement

  Job worker crashes mid-process      Transaction rollback or retry-safe
                                      job state; idempotent command

  Provider is unavailable             Keep pending state,
                                      retry/reconcile; never assume
                                      success
  -----------------------------------------------------------------------

## 13. Event and audit requirements

For each significant action, record: - Aggregate ID and event type. -
Previous/new state. - Actor and source. - Event occurrence time and
recorded time. - Reason and safe metadata. - Idempotency/correlation
key. - Related payment, reservation, shipment or return ID where
relevant.

Recommended event names: - `OrderPlaced` - `OrderConfirmed` -
`OrderCancelled` - `OrderProcessingStarted` - `OrderPacked` -
`OrderReadyForDispatch` - `OrderHandedToCourier` - `OrderDelivered` -
`DeliveryAttemptFailed` - `PaymentInitiated` - `PaymentSucceeded` -
`PaymentFailed` - `PaymentExpired` - `RefundInitiated` -
`RefundCompleted` - `RefundFailed` - `StockReserved` -
`StockReservationReleased` - `StockReservationExpired` -
`StockReservationConsumed` - `StockAdjusted` - `ReturnRequested` -
`ReturnApproved` - `ReturnRejected` - `ReturnReceived` -
`ReturnInspected` - `ExchangeDispatched` - `CODCollected` -
`CODSettlementReconciled`

These names are domain-event vocabulary, not necessarily a commitment to
deploy a separate event-bus platform. In the modular monolith, they can
initially be persisted through history/outbox records and processed by
reliable background jobs.

------------------------------------------------------------------------

## 14. Implementation guidance

### 14.1 Domain services

Create focused services such as: - `OrderService` - `PaymentService` -
`InventoryService` - `ReservationService` - `ShipmentService` -
`ReturnService` - `RefundService` - `CodSettlementService`

Route handlers should validate HTTP input and authentication, then call
domain services. They should not contain the state machine rules
themselves.

### 14.2 Transaction boundaries

Use PostgreSQL transactions for: - Checkout + order + reservations +
payment record. - Cancellation + reservation release + payment
cancellation/refund initiation record. - Courier handover + reservation
consumption + stock decrement + order/shipment updates. - Provider event
persistence + payment attempt/payment/order transition. - Return
inspection + stock disposition. - Refund amount validation + refund
record creation. - COD settlement reconciliation.

External network calls should not be held open inside long database
transactions. Use an outbox/job pattern: 1. Commit the local intent and
a job/outbox record. 2. Worker calls provider/bank/courier. 3. Worker
records result in a new transaction. 4. Retries use stable
idempotency/provider references.

### 14.3 State validation

Represent transitions in explicit service functions or transition maps.
Avoid accepting arbitrary target statuses from clients. The server
decides the next valid state based on current state and business
conditions.

### 14.4 Observability

Log: - State transition failures. - Duplicate and out-of-order provider
callbacks. - Reservation expiry lag. - Stock conflicts. - Payment/order
amount mismatches. - Refund failures. - COD settlement differences. -
Courier delivery failures.

Do not log secrets, OTPs, session tokens or unnecessary customer
financial/personal details.

------------------------------------------------------------------------

## 15. Test matrix

The following tests are mandatory before production. Tests should use a
real PostgreSQL test database for transaction, constraint and
concurrency behavior.

### 15.1 Order tests

-   [ ] Guest cannot create an order without authenticating.
-   [ ] Valid checkout creates one order and immutable snapshots.
-   [ ] Invalid product/variant or inactive variant is rejected.
-   [ ] Online order remains pending until payment is verified.
-   [ ] COD order remains pending until customer confirmation.
-   [ ] COD order cannot be dispatched before confirmation.
-   [ ] Customer can cancel before courier handover.
-   [ ] Customer cancellation after handover is rejected.
-   [ ] Staff cannot force an invalid transition.
-   [ ] Concurrent cancellation and handover result in one authoritative
    transition.
-   [ ] Customer-facing status mapping hides internal states.

### 15.2 Payment tests

-   [ ] Browser success redirect without server verification does not
    mark payment paid.
-   [ ] Valid provider success with matching amount/reference marks
    payment paid once.
-   [ ] Amount mismatch is rejected and flagged.
-   [ ] Wrong currency/provider/order reference is rejected.
-   [ ] Duplicate callback does not duplicate payment or order
    transition.
-   [ ] Failed attempt can be followed by a new attempt while order is
    valid.
-   [ ] Late success after expiry enters reconciliation workflow.
-   [ ] Two successful attempts trigger duplicate-capture handling.
-   [ ] Payment expiry does not override a verified success that won the
    transaction race.
-   [ ] Provider outage leaves payment pending or failed according to
    authoritative response, never guessed.

### 15.3 Inventory tests

-   [ ] Checkout reserves the requested variant quantity.
-   [ ] Available stock equals on-hand minus reserved.
-   [ ] Two concurrent buyers cannot reserve the final unit twice.
-   [ ] Multi-variant checkout rolls back all reservations if one line
    fails.
-   [ ] Reservation expiry releases stock exactly once.
-   [ ] Cancellation releases stock exactly once.
-   [ ] Handover consumes reservation and decrements on-hand once.
-   [ ] Reservation cannot be consumed after release/expiry.
-   [ ] Manual adjustment creates a stock movement and audit record.
-   [ ] Damaged return does not increase sellable stock.
-   [ ] Resellable inspected return increases stock once.

### 15.4 Delivery tests

-   [ ] Courier booking does not mark order shipped.
-   [ ] Physical handover records shipment and order transition.
-   [ ] Failed delivery creates a delivery attempt.
-   [ ] Retry is recorded as a new attempt.
-   [ ] Return-to-sender is not treated as customer return.
-   [ ] Out-of-order courier events do not regress shipment state
    incorrectly.

### 15.5 Returns/refunds/COD tests

-   [ ] Exchange request outside three-day voluntary window is rejected
    unless another legal/policy basis applies.
-   [ ] Return request for another customer's order is rejected.
-   [ ] Return quantity cannot exceed eligible quantity.
-   [ ] Partial return does not incorrectly mark whole order returned.
-   [ ] Replacement variant stock is checked/reserved for exchange.
-   [ ] Refund amount cannot exceed refundable balance.
-   [ ] Concurrent refunds cannot over-refund.
-   [ ] Failed refund remains visible and retryable.
-   [ ] COD refund requires bank-transfer reference before completion.
-   [ ] COD collection and courier remittance are separately reconciled.
-   [ ] COD settlement mismatch is flagged.

------------------------------------------------------------------------

## 16. Decisions still required

  -----------------------------------------------------------------------
  Decision                Recommended direction   Status
  ----------------------- ----------------------- -----------------------
  Online reservation      Configurable setting    Open
  expiry                  beginning at order      
                          creation; define        
                          duration                

  COD confirmation expiry Configurable setting    Open
                          beginning when          
                          confirmation request is 
                          sent                    

  Fulfillment reservation Define operational      Open
  timeout after           timeout and exception   
  payment/COD             process                 
  confirmation                                    

  Stock consumption point Courier handover, with  Proposed; confirm
                          explicit stock movement 

  Order completion timing Delivered immediately   Open
                          or after a defined      
                          post-delivery period    

  Exchange replacement    Linked replacement      Open
  modeling                order is preferred      

  Exchange return         Customer sends original Confirm detailed policy
  shipping                item; store pays        
                          outbound replacement    
                          delivery                

  Refund delivery-fee     Depends on reason,      Open
  treatment               policy and law          

  Partial refund discount Pro-rata or line-level  Open
  allocation              allocation rule         

  Late payment success    Record success and      Proposed
  after expiry            create                  
                          reconciliation/refund   
                          exception               

  Multiple successful     Flag duplicate capture  Proposed
  payment attempts        and reconcile/refund    

  COD collection evidence Define acceptable       Open
                          courier proof and       
                          manual process          

  Failed delivery retry   Staff-controlled,       Open
  count                   configurable policy     
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Approval checklist

-   [ ] Order states and allowed transitions match the store's
    fulfillment process.
-   [ ] Customer cancellation boundary at courier handover is correct.
-   [ ] Customer-facing statuses are sufficiently simple.
-   [ ] Online payment success is based on verified provider evidence.
-   [ ] COD confirmation is distinct from cash collection and courier
    settlement.
-   [ ] Payment attempts and retries are handled safely.
-   [ ] Reservation expiry and release are idempotent.
-   [ ] Inventory concurrency prevents overselling.
-   [ ] Stock is consumed at the agreed point in fulfillment.
-   [ ] Return inspection controls restocking.
-   [ ] Three-day voluntary exchange policy is represented without
    limiting mandatory legal rights.
-   [ ] Partial and full refunds are safe and auditable.
-   [ ] Delivery failure and retry behavior is clear.
-   [ ] Exchange replacement fulfillment is defined.
-   [ ] Critical race conditions and test cases are covered.

## 18. Approval status

**Status: Draft --- not approved for implementation yet.**

Review the transition rules and open decisions, especially reservation
expiry, stock consumption at handover, COD collection evidence, exchange
replacement orders and refund allocation. Once approved, use this
document as the basis for API contracts and domain-service tests.

Next document: **03 --- Backend API Specification**.
