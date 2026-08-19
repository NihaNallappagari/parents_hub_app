export default function AuthPage({ children }) {
  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-accent-700 via-accent-600 to-accent-800 flex-col items-center justify-center p-12 text-white">
        <div className="max-w-sm">
          <div className="w-24 h-24 mb-6 rounded-2xl bg-white/15 flex items-center justify-center text-5xl">
            👨‍👩‍👧‍👦
          </div>
          <h1 className="text-4xl font-display font-bold mb-4 leading-tight">Your village, always nearby</h1>
          <p className="text-accent-100 text-lg leading-relaxed mb-8">
            ParentsHub connects local parents for real-time help — from urgent medicine runs to babysitting swaps.
          </p>
          <div className="space-y-4">
            {[
              ["📍", "Hyperlocal", "See requests within miles of you"],
              ["⏱️", "Real-time", "Posts expire by urgency — 24h to 7 days — always fresh"],
              ["🏆", "Trusted", "Kudos system rewards helpful parents"],
            ].map(([emoji, title, desc]) => (
              <div key={title} className="flex items-start gap-3">
                <span className="text-2xl">{emoji}</span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-accent-100/80 text-sm">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8 bg-surface-subtle">{children}</div>
    </div>
  );
}
