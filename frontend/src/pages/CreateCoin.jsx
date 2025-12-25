import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { Coins, Sparkles, AlertCircle } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';

export default function CreateCoin() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [supply, setSupply] = useState('');
  const [description, setDescription] = useState('');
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

    setLoading(true);
    try {
      const res = await api.createCustomCoin({
        name,
        symbol: symbol.toUpperCase(),
        initial_supply: numSupply,
        description
      });
      toast.success(`${res.data.name} (${res.data.symbol}) created successfully!`);
      navigate('/dashboard');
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
                  <p className="font-mono font-bold">{name || 'Your Coin'}</p>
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
                  Create Coin
                </>
              )}
            </Button>
          </form>

          <div className="flex items-start gap-2 mt-6 text-[#52525B] text-sm">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
            <p>Your coin will start at $0.01. The entire initial supply will be credited to your wallet.</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
