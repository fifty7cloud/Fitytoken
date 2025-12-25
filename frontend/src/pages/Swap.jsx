import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { ArrowDownUp, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { toast } from 'sonner';

export default function Swap() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [coins, setCoins] = useState([]);
  const [customCoins, setCustomCoins] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [fromCoin, setFromCoin] = useState('');
  const [toCoin, setToCoin] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [swapping, setSwapping] = useState(false);
  const [estimate, setEstimate] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const coinParam = searchParams.get('coin');
    if (coinParam && coins.length > 0) {
      setToCoin(coinParam);
    }
  }, [searchParams, coins]);

  useEffect(() => {
    calculateEstimate();
  }, [fromCoin, toCoin, amount]);

  const fetchData = async () => {
    try {
      const [marketRes, customRes, walletRes] = await Promise.all([
        api.getMarketCoins(20),
        api.getCustomCoins(),
        api.getWallet()
      ]);
      setCoins(marketRes.data);
      setCustomCoins(customRes.data);
      setWallet(walletRes.data);
      
      // Set default from coin (first coin with balance)
      if (walletRes.data?.balances?.length > 0) {
        setFromCoin(walletRes.data.balances[0].coin_id);
      }
    } catch (err) {
      console.error('Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateEstimate = () => {
    if (!fromCoin || !toCoin || !amount || parseFloat(amount) <= 0) {
      setEstimate(null);
      return;
    }

    const fromPrice = getPrice(fromCoin);
    const toPrice = getPrice(toCoin);
    const rate = fromPrice / toPrice;
    const fee = parseFloat(amount) * 0.003;
    const netAmount = parseFloat(amount) - fee;
    const toAmount = netAmount * rate;

    setEstimate({
      rate,
      fee,
      toAmount
    });
  };

  const getPrice = (coinId) => {
    const marketCoin = coins.find(c => c.id === coinId);
    if (marketCoin) return marketCoin.current_price;
    
    const custom = customCoins.find(c => c.id === coinId);
    if (custom) return custom.current_price;
    
    return 1;
  };

  const getCoinName = (coinId) => {
    const marketCoin = coins.find(c => c.id === coinId);
    if (marketCoin) return marketCoin.name;
    
    const custom = customCoins.find(c => c.id === coinId);
    if (custom) return custom.name;
    
    const walletCoin = wallet?.balances?.find(b => b.coin_id === coinId);
    if (walletCoin) return walletCoin.name;
    
    return coinId;
  };

  const getBalance = (coinId) => {
    const balance = wallet?.balances?.find(b => b.coin_id === coinId);
    return balance?.amount || 0;
  };

  const handleSwap = async () => {
    if (!fromCoin || !toCoin || !amount) {
      toast.error('Please fill all fields');
      return;
    }

    const numAmount = parseFloat(amount);
    if (numAmount <= 0) {
      toast.error('Amount must be positive');
      return;
    }

    if (numAmount > getBalance(fromCoin)) {
      toast.error('Insufficient balance');
      return;
    }

    setSwapping(true);
    try {
      const res = await api.swap(fromCoin, toCoin, numAmount);
      toast.success(`Swapped ${numAmount} ${getCoinName(fromCoin)} for ${res.data.to_amount.toFixed(8)} ${getCoinName(toCoin)}`);
      setAmount('');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Swap failed');
    } finally {
      setSwapping(false);
    }
  };

  const handleFlip = () => {
    setFromCoin(toCoin);
    setToCoin(fromCoin);
  };

  const allCoins = [
    ...coins.map(c => ({ id: c.id, name: c.name, symbol: c.symbol })),
    ...customCoins.map(c => ({ id: c.id, name: c.name, symbol: c.symbol }))
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] pt-20 px-4" data-testid="swap-loading">
        <div className="max-w-lg mx-auto animate-pulse">
          <div className="h-96 bg-[#0A0A0A] rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="swap-page">
      <div className="max-w-lg mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <h1 className="font-mono font-bold text-2xl sm:text-3xl mb-2">SWAP</h1>
          <p className="text-[#A1A1AA]">Exchange coins instantly</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass p-6"
          data-testid="swap-card"
        >
          {/* From Section */}
          <div className="space-y-3 mb-2">
            <Label className="font-mono text-sm uppercase tracking-wider text-[#52525B]">From</Label>
            <div className="swap-input p-4 rounded">
              <div className="flex gap-4">
                <Select value={fromCoin} onValueChange={setFromCoin}>
                  <SelectTrigger className="w-40" data-testid="from-coin-select">
                    <SelectValue placeholder="Select coin" />
                  </SelectTrigger>
                  <SelectContent>
                    {wallet?.balances?.map(b => (
                      <SelectItem key={b.coin_id} value={b.coin_id}>
                        {b.symbol} - {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="flex-1 text-right font-mono text-xl bg-transparent border-0"
                  data-testid="swap-amount"
                />
              </div>
              {fromCoin && (
                <div className="flex justify-between mt-3 text-sm">
                  <span className="text-[#52525B]">Balance: {getBalance(fromCoin).toFixed(8)}</span>
                  <button
                    onClick={() => setAmount(getBalance(fromCoin).toString())}
                    className="text-[#7000FF] font-mono hover:underline"
                    data-testid="max-btn"
                  >
                    MAX
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Flip Button */}
          <div className="flex justify-center -my-2 relative z-10">
            <Button
              variant="outline"
              size="icon"
              onClick={handleFlip}
              className="rounded-full bg-[#050505] border-[#27272A] hover:bg-[#0A0A0A]"
              data-testid="flip-btn"
            >
              <ArrowDownUp size={18} />
            </Button>
          </div>

          {/* To Section */}
          <div className="space-y-3 mt-2">
            <Label className="font-mono text-sm uppercase tracking-wider text-[#52525B]">To</Label>
            <div className="swap-input p-4 rounded">
              <div className="flex gap-4">
                <Select value={toCoin} onValueChange={setToCoin}>
                  <SelectTrigger className="w-40" data-testid="to-coin-select">
                    <SelectValue placeholder="Select coin" />
                  </SelectTrigger>
                  <SelectContent>
                    {allCoins.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.symbol.toUpperCase()} - {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex-1 text-right font-mono text-xl text-[#A1A1AA]" data-testid="estimate-amount">
                  {estimate ? estimate.toAmount.toFixed(8) : '0.00'}
                </div>
              </div>
            </div>
          </div>

          {/* Estimate Info */}
          {estimate && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-6 p-4 bg-[#0A0A0A] border border-[#27272A] space-y-2"
              data-testid="swap-estimate"
            >
              <div className="flex justify-between text-sm">
                <span className="text-[#52525B]">Rate</span>
                <span className="font-mono">1 {getCoinName(fromCoin)} = {estimate.rate.toFixed(8)} {getCoinName(toCoin)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#52525B]">Fee (0.3%)</span>
                <span className="font-mono text-[#F59E0B]">{estimate.fee.toFixed(8)} {getCoinName(fromCoin)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#52525B]">You receive</span>
                <span className="font-mono text-success">{estimate.toAmount.toFixed(8)} {getCoinName(toCoin)}</span>
              </div>
            </motion.div>
          )}

          {/* Swap Button */}
          <Button
            onClick={handleSwap}
            disabled={swapping || !fromCoin || !toCoin || !amount}
            className="w-full mt-6 h-14 font-mono uppercase tracking-wider text-lg"
            data-testid="swap-btn"
          >
            {swapping ? (
              <>
                <RefreshCw size={20} className="mr-2 animate-spin" />
                Swapping...
              </>
            ) : (
              'Swap Now'
            )}
          </Button>

          {/* Warning */}
          <div className="flex items-start gap-2 mt-4 text-[#52525B] text-sm">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
            <p>Prices are live and may change. Swap fee is 0.3% of the transaction.</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
