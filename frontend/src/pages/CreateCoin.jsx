import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { Coins, Sparkles, AlertCircle, Rocket, Info } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Switch } from '../components/ui/switch';
import { toast } from 'sonner';

export default function CreateCoin() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [supply, setSupply] = useState('');
  const [description, setDescription] = useState('');
  const [enableGraduation, setEnableGraduation] = useState(true);
  const [graduationTarget, setGraduationTarget] = useState('10000');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!name || !symbol || !supply) {
      toast.error('Please fill all required fields');
      return;
    }

    if (symbol.length > 6) {
      toast.error('Symbol must be 6 characters or less');
      return;
    }

    const numSupply = parseFloat(supply);
    if (numSupply <= 0) {
      toast.error('Supply must be positive');
      return;
    }

    const numTarget = parseFloat(graduationTarget);
    if (enableGraduation && numTarget < 100) {
      toast.error('Graduation target must be at least $100');
      return;
    }

    setLoading(true);
    try {
      const res = await api.createCustomCoin({
        name,
        symbol: symbol.toUpperCase(),
        initial_supply: numSupply,
        description,
        enable_graduation: enableGraduation,
        graduation_target: numTarget
      });
      
      if (enableGraduation) {
        toast.success(`${res.data.name} created with Crypto Graduation enabled! Make your first purchase to activate presale.`);
        navigate(`/coin/${res.data.id}`);
      } else {
        toast.success(`${res.data.name} (${res.data.symbol}) created successfully!`);
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create coin');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="create-coin-page">
      <div className="max-w-lg mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <div className="w-16 h-16 bg-[#7000FF]/10 flex items-center justify-center mx-auto mb-4">
            <Coins size={32} className="text-[#7000FF]" />
          </div>
          <h1 className="font-mono font-bold text-2xl sm:text-3xl mb-2">CREATE YOUR COIN</h1>
          <p className="text-[#A1A1AA]">Launch your own digital currency</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass p-6"
          data-testid="create-coin-form"
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name" className="font-mono text-sm uppercase tracking-wider">
                Coin Name *
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., MoonToken"
                className="h-12 font-mono"
                required
                data-testid="coin-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="symbol" className="font-mono text-sm uppercase tracking-wider">
                Symbol * (max 6 chars)
              </Label>
              <Input
                id="symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="e.g., MOON"
                className="h-12 font-mono uppercase"
                maxLength={6}
                required
                data-testid="coin-symbol"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="supply" className="font-mono text-sm uppercase tracking-wider">
                Initial Supply *
              </Label>
              <Input
                id="supply"
                type="number"
                value={supply}
                onChange={(e) => setSupply(e.target.value)}
                placeholder="e.g., 1000000"
                className="h-12 font-mono"
                min="1"
                required
                data-testid="coin-supply"
              />
              <p className="text-[#52525B] text-sm">The initial supply will be added to your wallet</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description" className="font-mono text-sm uppercase tracking-wider">
                Description (optional)
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your coin..."
                className="font-mono min-h-24"
                data-testid="coin-description"
              />
            </div>

            {/* Crypto Graduation Toggle */}
            <div className="bg-[#0A0A0A] border border-[#27272A] p-4" data-testid="graduation-section">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Rocket size={20} className="text-[#7000FF]" />
                  <Label className="font-mono text-sm uppercase tracking-wider cursor-pointer">
                    Enable Crypto Graduation
                  </Label>
                </div>
                <Switch
                  checked={enableGraduation}
                  onCheckedChange={setEnableGraduation}
                  data-testid="graduation-toggle"
                />
              </div>

              {enableGraduation && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="space-y-4"
                >
                  <div className="p-3 bg-[#7000FF]/10 border border-[#7000FF]/30 text-sm">
                    <div className="flex gap-2">
                      <Info size={16} className="text-[#7000FF] flex-shrink-0 mt-0.5" />
                      <div className="text-[#A1A1AA]">
                        <p className="mb-2"><strong className="text-white">How Crypto Graduation works:</strong></p>
                        <ul className="space-y-1 list-disc list-inside">
                          <li>You (creator) must make the first purchase to activate presale</li>
                          <li>Other buyers can join the presale once activated</li>
                          <li>Progress bar fills as users buy (0% → 100%)</li>
                          <li>At 100%, token is fully listed and presale tokens are distributed</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="font-mono text-sm uppercase tracking-wider">
                      Graduation Target (USD)
                    </Label>
                    <Input
                      type="number"
                      value={graduationTarget}
                      onChange={(e) => setGraduationTarget(e.target.value)}
                      placeholder="10000"
                      className="h-12 font-mono"
                      min="100"
                      data-testid="graduation-target"
                    />
                    <p className="text-[#52525B] text-sm">
                      Total USD needed for 100% graduation (min $100)
                    </p>
                  </div>

                  {/* Visual Preview */}
                  <div className="space-y-2">
                    <p className="text-[#52525B] text-xs uppercase">Preview Progress Bar</p>
                    <div className="h-3 bg-[#121212] overflow-hidden">
                      <div className="h-full w-0 bg-gradient-to-r from-[#7000FF] to-[#9333EA]" />
                    </div>
                    <div className="flex justify-between text-xs text-[#52525B] font-mono">
                      <span>0%</span>
                      <span>${parseFloat(graduationTarget || 0).toLocaleString()} target</span>
                      <span>100%</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Preview */}
            <div className="bg-[#0A0A0A] border border-[#27272A] p-4" data-testid="coin-preview">
              <p className="font-mono text-sm text-[#52525B] uppercase mb-3">Preview</p>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#7000FF]/20 flex items-center justify-center">
                  <span className="font-mono font-bold text-[#7000FF]">
                    {symbol.slice(0, 2) || '??'}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-mono font-bold">{name || 'Your Coin'}</p>
                    {enableGraduation && (
                      <span className="px-1.5 py-0.5 bg-[#7000FF]/10 text-[#7000FF] text-xs font-mono">
                        PRESALE
                      </span>
                    )}
                  </div>
                  <p className="text-[#52525B] font-mono text-sm">{symbol || 'SYMBOL'}</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="font-mono font-bold">$0.0100</p>
                  <p className="text-[#52525B] text-sm">Initial Price</p>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-14 font-mono uppercase tracking-wider text-lg gap-2"
              data-testid="create-coin-btn"
            >
              {loading ? (
                'Creating...'
              ) : (
                <>
                  <Sparkles size={20} />
                  {enableGraduation ? 'Launch with Graduation' : 'Create Coin'}
                </>
              )}
            </Button>
          </form>

          <div className="flex items-start gap-2 mt-6 text-[#52525B] text-sm">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
            <p>
              {enableGraduation 
                ? 'Your coin starts in presale. Make your first purchase to activate it for other buyers.'
                : 'Your coin will start at $0.01. The entire initial supply will be credited to your wallet.'}
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
