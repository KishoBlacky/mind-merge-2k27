/** Brand artwork lives in client/public: logo.png (full logo incl. 2K27, transparent), logo-mark.png (bubble icon), favicon.png. */
export function LogoMark({ size = 36 }) {
  return <img src="/logo-mark.png" alt="" aria-hidden="true" width={size} height={Math.round(size * 0.71)} className="shrink-0 object-contain" />;
}

export default function Logo({ className = '', height = 60 }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img src="/logo.png" alt="Mind Merge 2K27" width={Math.round(height * 1.258)} height={height} style={{ height }} className="w-auto" />
    </span>
  );
}
