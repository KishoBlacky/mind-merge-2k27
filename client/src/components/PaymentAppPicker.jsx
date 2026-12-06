import { motion } from 'framer-motion';

function GooglePayLogo() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09A6.97 6.97 0 0 1 5.47 12c0-.72.13-1.43.37-2.09V7.07H2.18A11.01 11.01 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84Z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
          fill="#EA4335"
        />
      </svg>
    </div>
  );
}

function PhonePeLogo() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5F259F] shadow-sm">
      <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
        <path
          d="M10.5 9.5h11.2M18.6 9.5v4.3c0 3.2-2.2 5.5-5.3 5.5H12l7.1 5.7M13.3 9.5v9.8"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </div>
  );
}

function PaytmLogo() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white px-1 shadow-sm">
      <div className="flex flex-col items-center leading-none">
        <span className="font-sans text-[10px] font-black tracking-tight">
          <span className="text-[#002970]">Pay</span>
          <span className="text-[#00BAF2]">tm</span>
        </span>
        <span className="mt-0.5 h-0.5 w-6 rounded-full bg-[#00BAF2]" />
      </div>
    </div>
  );
}

function CredLogo() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-[#0D0D11] shadow-sm">
      <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
        <path
          d="M7 7h18v11.5c0 4.6-4.2 7.8-9 9.5-4.8-1.7-9-4.9-9-9.5V7Z"
          stroke="#F4F0E8"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M11.5 11.5h9v5.8c0 2.5-2 4.3-4.5 5.4-2.5-1.1-4.5-2.9-4.5-5.4v-5.8Z"
          stroke="#D6B36A"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function NaviLogo() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#250743] shadow-sm">
      <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
        <path
          d="M8.5 23.5V8.5l7.5 8.5V8.5m0 15V17l7.5 6.5V8.5"
          stroke="#00D09C"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export const UPI_APPS = [
  {
    id: 'gpay',
    name: 'Google Pay',
    subtitle: 'UPI & Cards',
    androidPackage: 'com.google.android.apps.nbu.paisa.user',
    schemePrefix: 'tez://upi/pay',
    Logo: GooglePayLogo,
    cardClass:
      'border-[#4285F4]/30 bg-gradient-to-br from-[#0F172A] to-[#13213F] hover:border-[#4285F4]/75 hover:shadow-[0_10px_28px_-10px_rgba(66,133,244,0.45)]',
    activeClass: 'border-[#4285F4] ring-2 ring-[#4285F4]/35',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    subtitle: 'Instant UPI',
    androidPackage: 'com.phonepe.app',
    schemePrefix: 'phonepe://pay',
    Logo: PhonePeLogo,
    cardClass:
      'border-[#8B5CF6]/35 bg-gradient-to-br from-[#190B33] to-[#27114D] hover:border-[#A78BFA] hover:shadow-[0_10px_28px_-10px_rgba(95,37,159,0.55)]',
    activeClass: 'border-[#A78BFA] ring-2 ring-[#8B5CF6]/40',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    subtitle: 'Paytm UPI',
    androidPackage: 'net.one97.paytm',
    schemePrefix: 'paytmmp://pay',
    Logo: PaytmLogo,
    cardClass:
      'border-[#00BAF2]/30 bg-gradient-to-br from-[#081A3A] to-[#0E284D] hover:border-[#00BAF2] hover:shadow-[0_10px_28px_-10px_rgba(0,186,242,0.45)]',
    activeClass: 'border-[#00BAF2] ring-2 ring-[#00BAF2]/35',
  },
  {
    id: 'cred',
    name: 'CRED Pay',
    subtitle: 'CRED UPI',
    androidPackage: 'com.dreamplug.androidapp',
    schemePrefix: 'credpay://upi/pay',
    Logo: CredLogo,
    cardClass:
      'border-white/20 bg-gradient-to-br from-[#0B0C10] to-[#1A1C24] hover:border-[#D6B36A]/75 hover:shadow-[0_10px_28px_-10px_rgba(214,179,106,0.35)]',
    activeClass: 'border-[#D6B36A] ring-2 ring-[#D6B36A]/35',
  },
  {
    id: 'navi',
    name: 'Navi Pay',
    subtitle: 'Navi UPI',
    androidPackage: 'com.naviapp',
    schemePrefix: 'navipay://pay',
    Logo: NaviLogo,
    cardClass:
      'border-[#00D09C]/30 bg-gradient-to-br from-[#1B0936] to-[#102A33] hover:border-[#00D09C] hover:shadow-[0_10px_28px_-10px_rgba(0,208,156,0.4)]',
    activeClass: 'border-[#00D09C] ring-2 ring-[#00D09C]/35',
  },
];

export function buildAppDeepLink(app, upiQuery, { isAndroid = false, isChrome = false, fallbackUrl = '' } = {}) {
  if (!app || !upiQuery) return '';
  if (isAndroid && isChrome && app.androidPackage) {
    const fallbackParam = fallbackUrl ? `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};` : '';
    return `intent://pay?${upiQuery}#Intent;scheme=upi;package=${app.androidPackage};${fallbackParam}end;`;
  }
  return `${app.schemePrefix}?${upiQuery}`;
}

export default function PaymentAppPicker({
  selectedAppId,
  launchingAppId,
  unavailableApp,
  standardUpiUri,
  amountLabel,
  onSelectApp,
  onUseStandardUpi,
  disabled = false,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4 rounded-2xl border border-electric/30 bg-midnight/90 p-5"
    >
      <div>
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan">
          UPI PAYMENT GATEWAY
        </p>
        <h3 className="mt-1 font-display text-lg font-bold text-white">
          Choose Your Payment App
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-softwhite/75">
          Select your preferred UPI application to complete your registration payment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {UPI_APPS.map((app, idx) => {
          const Logo = app.Logo;
          const isLaunching = launchingAppId === app.id;
          const isSelected = selectedAppId === app.id;
          const isLast = idx === UPI_APPS.length - 1;

          return (
            <motion.button
              key={app.id}
              type="button"
              disabled={disabled || Boolean(launchingAppId)}
              whileHover={{ scale: disabled ? 1 : 1.015 }}
              whileTap={{ scale: disabled ? 1 : 0.98 }}
              onClick={() => onSelectApp(app)}
              className={`group flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-65 ${
                app.cardClass
              } ${isSelected ? app.activeClass : ''} ${isLast ? 'sm:col-span-2' : ''}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <Logo />
                <div className="min-w-0">
                  <span className="block truncate font-display text-sm font-bold text-white">
                    {app.name}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-softwhite/70">
                    {isLaunching ? 'Opening app…' : app.subtitle}
                  </span>
                </div>
              </div>

              {isLaunching ? (
                <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-cyan" />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-softwhite/75 transition group-hover:border-white/30 group-hover:text-white">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* App Unavailable Fallback (never silently redirects to another app) */}
      {unavailableApp && (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-amber-400/40 bg-amber-950/50 p-3.5 text-xs text-amber-100"
        >
          <p className="font-semibold">
            {unavailableApp.name} is unavailable or could not be opened on this device/browser.
          </p>
          <p className="text-amber-100/85">
            Choose another installed payment app above, scan the dynamic UPI QR code below, or open the standard UPI app chooser.
          </p>
          {standardUpiUri && (
            <div className="flex flex-wrap gap-2">
              <a
                href={standardUpiUri}
                onClick={onUseStandardUpi}
                className="inline-flex items-center justify-center rounded-full bg-electric px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan hover:text-midnight"
              >
                Use Standard UPI Payment ({amountLabel})
              </a>
            </div>
          )}
        </div>
      )}

      {/* Explicit Standard UPI fallback link for any device */}
      {!unavailableApp && standardUpiUri && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
          <span className="text-mutedgrey">Prefer another UPI app (BHIM, Amazon Pay, etc.)?</span>
          <a
            href={standardUpiUri}
            onClick={onUseStandardUpi}
            className="font-semibold text-cyan hover:underline"
          >
            Standard UPI Option
          </a>
        </div>
      )}
    </motion.div>
  );
}
