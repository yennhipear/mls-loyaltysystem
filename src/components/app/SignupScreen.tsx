import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, MessageSquareText, RotateCcw } from "lucide-react";

import { FauxQr } from "@/components/app/PhoneSheet";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import {
  findCustomer,
  generateOtp,
  maskPhone,
  normalizePhone,
  OTP_LOCK_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MINUTES,
  validateRegistration,
  verifyOtp,
  type OtpSession,
  type RegisterError,
} from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { Customer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type Mode = "register" | "login";
type Step = { kind: "form" } | { kind: "otp"; session: OtpSession } | { kind: "done"; customer: Customer };
type OtpError = "otp" | "otp_expired" | "otp_locked";
type FormError = { reason: RegisterError | OtpError | "not_found"; existing?: Customer; attemptsLeft?: number };

const ERR: Record<RegisterError, string> = {
  invalid_phone: "Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số, bắt đầu bằng 0.",
  invalid_name: "Vui lòng nhập họ tên (ít nhất 2 ký tự).",
  invalid_birthday: "Ngày sinh không hợp lệ.",
  no_consent: "Vui lòng đồng ý với chính sách bảo vệ dữ liệu cá nhân để tiếp tục.",
  duplicate: "Số điện thoại này đã được đăng ký.",
  system_error: "Có lỗi hệ thống, tài khoản chưa được tạo. Vui lòng thử lại.",
};

/** UC-03 AF-02 — customer self sign-up on the app with SMS OTP (and demo sign-in for existing members). */
export function SignupScreen() {
  const { state, actions } = useLoyalty();
  const [mode, setMode] = useState<Mode>("register");
  const [step, setStep] = useState<Step>({ kind: "form" });
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [birthday, setBirthday] = useState("");
  const [code, setCode] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);

  function switchMode(m: Mode) {
    setMode(m);
    setStep({ kind: "form" });
    setError(null);
    setCode("");
  }

  function sendOtp() {
    setError(null);
    if (mode === "register") {
      const invalid = validateRegistration(state, { phone, name, ...(birthday ? { birthday } : {}) });
      if (invalid) return setError({ reason: invalid });
      if (!consent) return setError({ reason: "no_consent" });
    } else {
      if (!findCustomer(state, normalizePhone(phone))) return setError({ reason: "not_found" });
    }
    // A locked number stays locked even if a new code is requested
    const lockedUntil = step.kind === "otp" ? step.session.lockedUntil : undefined;
    if (lockedUntil && Date.now() < new Date(lockedUntil).getTime()) return setError({ reason: "otp_locked" });
    actions.logEvent("OTP", `Gửi OTP qua SMS tới ${maskPhone(normalizePhone(phone))} (hiệu lực ${OTP_TTL_MINUTES} phút)`);
    setCode("");
    setStep({ kind: "otp", session: { code: generateOtp(), sentAt: new Date().toISOString(), attempts: 0 } });
  }

  async function verify(session: OtpSession) {
    const checked = verifyOtp(session, code);
    if (!checked.ok) {
      setStep({ kind: "otp", session: checked.session });
      setCode("");
      if (checked.reason === "locked") actions.logEvent("OTP", `Nhập sai OTP ${OTP_MAX_ATTEMPTS} lần — tạm khoá ${maskPhone(normalizePhone(phone))} trong ${OTP_LOCK_MINUTES} phút`, "warn");
      return setError({ reason: checked.reason === "locked" ? "otp_locked" : checked.reason === "expired" ? "otp_expired" : "otp", attemptsLeft: checked.attemptsLeft });
    }
    setError(null);
    setBusy(true);
    await new Promise((r) => setTimeout(r, 700));
    setBusy(false);
    if (mode === "login") {
      const c = findCustomer(state, normalizePhone(phone));
      if (c) actions.setActiveCustomer(c.id);
      return;
    }
    const res = actions.register({ phone, name, ...(birthday ? { birthday } : {}), channel: "app", consent });
    if (res.ok) setStep({ kind: "done", customer: res.customer });
    else {
      setError({ reason: res.reason, ...(res.existing ? { existing: res.existing } : {}) });
      if (res.reason !== "system_error") setStep({ kind: "form" });
    }
  }

  if (step.kind === "done") {
    const c = step.customer;
    return (
      <div className="space-y-4 p-5 text-center">
        <div className="mx-auto grid size-16 animate-pop place-items-center rounded-full bg-success/15 text-success">
          <CheckCircle2 className="size-9" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-extrabold">Đăng ký thành công!</h2>
          <p className="text-sm text-muted-foreground">Chào mừng {c.name} đến với MLS Loyalty</p>
        </div>
        <div className="mx-auto w-fit rounded-2xl border border-border bg-card p-3 shadow-soft">
          <FauxQr value={c.memberCode} className="size-36" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Mã thành viên</p>
          <p className="font-display text-xl font-bold tracking-wider">{c.memberCode}</p>
          <p className="text-xs text-muted-foreground">hoặc đọc số điện thoại {c.phone} khi thanh toán</p>
        </div>
        <div className="flex items-center justify-center gap-2 text-sm">
          <TierBadge tier={c.tier} /> <span className="tabular">0 điểm</span>
        </div>
        <Button variant="brand" size="xl" className="w-full" onClick={() => actions.setActiveCustomer(c.id)}>
          Bắt đầu tích điểm <ArrowRight />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5">
      <div className="pt-2 text-center">
        <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-brand font-display text-sm font-extrabold text-primary-foreground shadow-glow">
          MLS
        </div>
        <h2 className="font-display text-2xl font-extrabold">{mode === "register" ? "Trở thành thành viên" : "Đăng nhập"}</h2>
        <p className="text-sm text-muted-foreground">
          {mode === "register" ? "Tích điểm từ hoá đơn đầu tiên, nhận ưu đãi theo hạng." : "Nhập số điện thoại đã đăng ký để nhận mã OTP."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 text-xs">
        {(
          [
            ["register", "Đăng ký"],
            ["login", "Đăng nhập"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => switchMode(k)} className={cn("rounded-full py-1.5", mode === k ? "bg-card font-semibold shadow-soft" : "text-muted-foreground")}>
            {l}
          </button>
        ))}
      </div>

      {step.kind === "form" ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            sendOtp();
          }}
        >
          <Field label="Số điện thoại" htmlFor="su-phone">
            <Input id="su-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" placeholder="09xx xxx xxx" autoComplete="tel" />
          </Field>
          {mode === "register" && (
            <>
              <Field label="Họ và tên" htmlFor="su-name">
                <Input id="su-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" autoComplete="name" />
              </Field>
              <Field label="Ngày sinh (tuỳ chọn)" htmlFor="su-bday" hint="Để nhận coupon sinh nhật. Sau khi đăng ký, chỉ nhân viên cửa hàng mới sửa được.">
                <Input id="su-bday" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
              </Field>
              <label className="flex items-start gap-2 text-xs leading-snug text-muted-foreground">
                <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} aria-label="Đồng ý chính sách bảo vệ dữ liệu cá nhân" className="mt-0.5" />
                <span>Tôi đồng ý để MLS thu thập và xử lý số điện thoại, họ tên, ngày sinh và lịch sử mua hàng theo chính sách bảo vệ dữ liệu cá nhân.</span>
              </label>
            </>
          )}
          {error && <ErrorBox error={error} onLogin={() => switchMode("login")} />}
          <Button type="submit" variant="brand" size="xl" className="w-full">
            Gửi mã OTP
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-2 rounded-2xl border border-border bg-card p-3 text-sm shadow-soft">
            <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">SMS · MLS (bản demo)</span>
              Mã OTP của bạn là <b className="font-mono tracking-widest">{step.session.code}</b>, có hiệu lực {OTP_TTL_MINUTES} phút. Không chia sẻ mã này cho bất kỳ ai.
            </p>
          </div>
          <div className="space-y-2 text-center">
            <p className="text-sm text-muted-foreground">Nhập mã 6 số đã gửi tới {maskPhone(normalizePhone(phone))}</p>
            <div className="flex justify-center">
              <InputOTP maxLength={6} value={code} onChange={setCode} aria-label="Mã OTP" autoFocus inputMode="numeric">
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
          </div>
          {error && <ErrorBox error={error} onLogin={() => switchMode("login")} />}
          <Button variant="brand" size="xl" className="w-full" disabled={code.length < 6 || busy} onClick={() => verify(step.session)}>
            {busy ? <Loader2 className="animate-spin" /> : error?.reason === "system_error" ? <RotateCcw /> : null}
            {error?.reason === "system_error" ? "Thử lại" : mode === "register" ? "Xác nhận đăng ký" : "Đăng nhập"}
          </Button>
          <div className="flex justify-between text-xs">
            <button className="text-muted-foreground hover:text-foreground" onClick={() => setStep({ kind: "form" })}>
              ← Sửa thông tin
            </button>
            <button className="font-semibold text-primary" onClick={sendOtp}>
              Gửi lại mã
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ErrorBox({ error, onLogin }: { error: FormError; onLogin: () => void }) {
  const msg =
    error.reason === "otp"
      ? `Mã OTP không đúng. Bạn còn ${error.attemptsLeft ?? 0} lần thử.`
      : error.reason === "otp_expired"
        ? `Mã OTP đã hết hiệu lực sau ${OTP_TTL_MINUTES} phút. Vui lòng chọn “Gửi lại mã”.`
        : error.reason === "otp_locked"
          ? `Bạn đã nhập sai ${OTP_MAX_ATTEMPTS} lần. Số điện thoại tạm khoá xác thực trong ${OTP_LOCK_MINUTES} phút.`
          : error.reason === "not_found"
            ? "Số điện thoại chưa có tài khoản. Hãy chọn Đăng ký."
            : ERR[error.reason];
  return (
    <div role="alert" className="flex gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
      <div>
        <p>{msg}</p>
        {error.reason === "duplicate" && (
          <button onClick={onLogin} className="mt-1 font-semibold text-primary underline-offset-4 hover:underline">
            Đăng nhập vào tài khoản hiện có
          </button>
        )}
      </div>
    </div>
  );
}
