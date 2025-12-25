import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { motion } from 'framer-motion';
import { ArrowRight, Zap, Shield, Coins } from 'lucide-react';

export default function Landing() {
  const features = [
    { icon: Zap, title: 'Instant Swaps', desc: 'Exchange crypto in seconds with minimal fees' },
    { icon: Shield, title: 'Secure', desc: 'Your assets protected with industry-leading security' },
    { icon: Coins, title: 'Create Coins', desc: 'Launch your own digital currency instantly' },
  ];

  return (
    <div className="min-h-screen bg-[#050505] noise-overlay" data-testid="landing-page">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center hero-gradient">
        <div className="absolute inset-0 grid-bg opacity-50" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left Content */}
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-8"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#0A0A0A] border border-[#27272A]">
                <span className="w-2 h-2 rounded-full bg-success pulse-live" />
                <span className="font-mono text-sm text-[#A1A1AA]">LIVE ON MAINNET</span>
              </div>

              <h1 className="font-mono font-black text-5xl sm:text-6xl lg:text-7xl leading-none tracking-tight">
                SWAP.<br />
                <span className="text-[#7000FF]">CREATE.</span><br />
                TRADE.
              </h1>

              <p className="text-lg text-[#A1A1AA] max-w-md leading-relaxed">
                The next-gen crypto exchange. Swap popular coins, create your own tokens, and build your portfolio with zero friction.
              </p>

              <div className="flex flex-wrap gap-4">
                <Link to="/register">
                  <Button size="lg" className="gap-2 font-mono uppercase tracking-wider" data-testid="hero-get-started">
                    Get Started <ArrowRight size={18} />
                  </Button>
                </Link>
                <Link to="/market">
                  <Button size="lg" variant="outline" className="font-mono uppercase tracking-wider" data-testid="hero-view-market">
                    View Market
                  </Button>
                </Link>
              </div>

              <div className="flex gap-8 pt-4">
                <div>
                  <p className="font-mono font-bold text-2xl">$2.4B+</p>
                  <p className="text-[#52525B] text-sm">Trading Volume</p>
                </div>
                <div>
                  <p className="font-mono font-bold text-2xl">50K+</p>
                  <p className="text-[#52525B] text-sm">Active Traders</p>
                </div>
                <div>
                  <p className="font-mono font-bold text-2xl">0.3%</p>
                  <p className="text-[#52525B] text-sm">Swap Fee</p>
                </div>
              </div>
            </motion.div>

            {/* Right Visual */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="hidden lg:block"
            >
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-r from-[#7000FF]/20 to-transparent blur-3xl" />
                <img
                  src="https://images.unsplash.com/photo-1669060534046-6271062c85b1?w=600&q=80"
                  alt="Crypto"
                  className="relative rounded-lg border border-[#27272A] shadow-2xl"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-[#0A0A0A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-mono font-bold text-3xl sm:text-4xl mb-4">WHY FITY?</h2>
            <p className="text-[#A1A1AA] max-w-xl mx-auto">Built for speed, designed for traders</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#050505] border border-[#27272A] p-8 hover:border-[#7000FF]/50 transition-colors"
                  data-testid={`feature-${i}`}
                >
                  <div className="w-12 h-12 flex items-center justify-center bg-[#7000FF]/10 mb-6">
                    <Icon size={24} className="text-[#7000FF]" />
                  </div>
                  <h3 className="font-mono font-bold text-xl mb-3">{feature.title}</h3>
                  <p className="text-[#A1A1AA]">{feature.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="glass p-12 text-center"
          >
            <h2 className="font-mono font-bold text-3xl sm:text-4xl mb-4">READY TO START TRADING?</h2>
            <p className="text-[#A1A1AA] mb-8 max-w-xl mx-auto">
              Join thousands of traders on the fastest-growing crypto exchange.
            </p>
            <Link to="/register">
              <Button size="lg" className="gap-2 font-mono uppercase" data-testid="cta-register">
                Create Account <ArrowRight size={18} />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#27272A] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-white flex items-center justify-center">
              <span className="font-mono font-black text-black text-xs">F</span>
            </div>
            <span className="font-mono text-sm text-[#52525B]">FITY © 2024</span>
          </div>
          <p className="text-[#52525B] text-sm">Trade responsibly. Not financial advice.</p>
        </div>
      </footer>
    </div>
  );
}
