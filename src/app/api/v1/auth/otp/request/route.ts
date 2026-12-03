import { handle, ok, assertSameOrigin } from "@/lib/api";
import { otpRequestSchema } from "@/lib/validation";
import { requestOtp } from "@/lib/auth";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const input = otpRequestSchema.parse(await req.json());
    const result = await requestOtp(input.phone);
    return ok(result);
  });
}
