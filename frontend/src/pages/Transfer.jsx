import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { Send, Search, User, AlertCircle, CheckCircle } from 'lucide-react';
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

export default function Transfer() {
  const [wallet, setWallet] = useState(null);
  const [recipientId, setRecipientId] = useState('');
  const [selectedCoin, setSelectedCoin] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    fetchWallet();
  }, []);

  const fetchWallet = async () => {
    try {
      const res = await api.getWallet();
      setWallet(res.data);
      if (res.data.balances?.length > 0) {
        setSelectedCoin(res.data.balances[0].coin_id);
      }
    } catch (err) {
      console.error('Failed to fetch wallet:', err);
    }
  };

  const getBalance = (coinId) => {
    const balance = wallet?.balances?.find(b => b.coin_id === coinId);
    return balance?.amount || 0;
  };

  const getSymbol = (coinId) => {
    const balance = wallet?.balances?.find(b => b.coin_id === coinId);
    return balance?.symbol || coinId.toUpperCase();
  };

  const handleTransfer = async () => {
    if (!recipientId || !selectedCoin || !amount) {
      toast.error('Please fill all fields');
      return;
    }

    const numAmount = parseFloat(amount);
    if (numAmount <= 0) {
      toast.error('Amount must be positive');
      return;
    }

    if (numAmount > getBalance(selectedCoin)) {
      toast.error('Insufficient balance');
      return;
    }

    setLoading(true);
    setSuccess(null);
    try {
      const res = await api.transfer(recipientId, selectedCoin, numAmount);
      setSuccess(res.data);
      toast.success(`Sent ${numAmount} ${getSymbol(selectedCoin)} successfully!`);
      setAmount('');
      setRecipientId('');
      fetchWallet();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="transfer-page">
      <div className="max-w-lg mx-auto px-4">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="w-16 h-16 bg-[#7000FF]/10 flex items-center justify-center mx-auto mb-4">
            <Send size={32} className="text-[#7000FF]" />
          </div>
          <h1 className="font-mono font-bold text-2xl sm:text-3xl mb-2">SEND TOKENS</h1>
          <p className="text-[#A1A1AA]">Transfer tokens to another Fity user</p>
        </motion.div>

        {success ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass p-8 text-center"
            data-testid="transfer-success"
          >
            <CheckCircle size={48} className="mx-auto text-success mb-4" />
            <h2 className="font-mono font-bold text-2xl mb-4">TRANSFER COMPLETE</h2>
            <div className="space-y-2 text-left bg-[#0A0A0A] p-4 mb-6">
              <div className="flex justify-between">
                <span className="text-[#52525B]">Amount</span>
                <span className="font-mono font-bold text-success">+{success.amount} {success.coin}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">To</span>
                <span className="font-mono text-sm">{success.to_user.slice(0, 8)}...</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Transfer ID</span>
                <span className="font-mono text-sm text-[#52525B]">{success.transfer_id.slice(0, 8)}...</span>
              </div>
            </div>
            <Button onClick={() => setSuccess(null)} className="w-full font-mono uppercase">
              Send Another
            </Button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass p-6"
            data-testid="transfer-form"
          >
            {/* Recipient */}
            <div className="space-y-2 mb-6">
              <Label className="font-mono text-sm uppercase tracking-wider">Recipient User ID</Label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                <Input
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  placeholder="Enter recipient's user ID"
                  className="pl-10 h-12 font-mono"
                  data-testid="recipient-input"
                />
              </div>
              <p className="text-[#52525B] text-xs">Ask the recipient for their User ID from their dashboard</p>
            </div>

            {/* Coin Selection */}
            <div className="space-y-2 mb-6">
              <Label className="font-mono text-sm uppercase tracking-wider">Token</Label>
              <Select value={selectedCoin} onValueChange={setSelectedCoin}>
                <SelectTrigger className="h-12" data-testid="coin-select">
                  <SelectValue placeholder="Select token" />
                </SelectTrigger>
                <SelectContent>
                  {wallet?.balances?.map((b) => (
                    <SelectItem key={b.coin_id} value={b.coin_id}>
                      {b.symbol} - {b.name} ({b.amount.toFixed(4)} available)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Amount */}
            <div className="space-y-2 mb-6">
              <div className="flex justify-between">
                <Label className="font-mono text-sm uppercase tracking-wider">Amount</Label>
                <span className="text-[#52525B] text-sm">
                  Balance: {getBalance(selectedCoin).toFixed(4)} {getSymbol(selectedCoin)}
                </span>
              </div>
              <div className="swap-input p-4 rounded">
                <div className="flex gap-4">
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="flex-1 text-right font-mono text-xl bg-transparent border-0"
                    data-testid="amount-input"
                  />
                  <button
                    onClick={() => setAmount(getBalance(selectedCoin).toString())}
                    className="text-[#7000FF] font-mono text-sm hover:underline"
                    data-testid="max-btn"
                  >
                    MAX
                  </button>
                </div>
              </div>
            </div>

            {/* Send Button */}
            <Button
              onClick={handleTransfer}
              disabled={loading || !recipientId || !selectedCoin || !amount}
              className="w-full h-14 font-mono uppercase tracking-wider text-lg gap-2"
              data-testid="send-btn"
            >
              {loading ? 'Sending...' : <><Send size={20} /> Send Tokens</>}
            </Button>

            {/* Warning */}
            <div className="flex items-start gap-2 mt-4 text-[#52525B] text-sm">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <p>Double-check the recipient ID before sending. Transfers cannot be reversed.</p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
