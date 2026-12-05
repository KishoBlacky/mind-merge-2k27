// Fixed, decorative backdrop for the public site: the flyer's blue-to-violet wash with slow drifting orbs.
export default function Background() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-royal via-[#33309f] to-grape">
      <div className="orb-a absolute -left-32 top-10 h-[34rem] w-[34rem] rounded-full bg-sky/25 blur-[110px]" />
      <div className="orb-b absolute -right-24 top-1/3 h-[30rem] w-[30rem] rounded-full bg-flame/20 blur-[120px]" />
      <div className="orb-a absolute bottom-[-10rem] left-1/3 h-[28rem] w-[28rem] rounded-full bg-grape-400/30 blur-[110px]" />
      <svg className="ring-spin absolute -right-48 -top-48 h-[44rem] w-[44rem] opacity-[0.12]" viewBox="0 0 200 200" fill="none" stroke="#fff">
        <circle cx="100" cy="100" r="96" strokeWidth=".6" strokeDasharray="2 5" />
        <circle cx="100" cy="100" r="70" strokeWidth=".6" />
        <circle cx="100" cy="100" r="44" strokeWidth=".6" strokeDasharray="1 3" />
      </svg>
      <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
    </div>
  );
}
