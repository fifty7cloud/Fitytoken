import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { History, ArrowRightLeft, Download, PlusCircle, RefreshCw } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchTransactions = async () => {
    try {
      const res = await api.getTransactions();
      setTransactions(res.data);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const getTypeIcon = (type) => {
    switch (type) {
      case 'swap':
        return <ArrowRightLeft size={16} className="text-[#7000FF]" />;
      case 'deposit':
        return <Download size={16} className="text-success" />;
      case 'coin_creation':
        return <PlusCircle size={16} className="text-[#F59E0B]" />;
      default:
        return <History size={16} className="text-[#52525B]" />;
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case 'swap':
        return 'Swap';
      case 'deposit':
        return 'Deposit';
      case 'coin_creation':
        return 'Created Coin';
      default:
        return type;
    }
  };

  const formatDate = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="transactions-page">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8"
        >
          <div>
            <h1 className="font-mono font-bold text-2xl sm:text-3xl mb-2">TRANSACTION HISTORY</h1>
            <p className="text-[#A1A1AA]">Your recent activity</p>
          </div>
          <Button onClick={fetchTransactions} variant="outline" className="gap-2" data-testid="refresh-txs">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </Button>
        </motion.div>

        {/* Transactions List */}
        {loading ? (
          <div className="space-y-4" data-testid="txs-loading">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-[#0A0A0A] animate-pulse rounded" />
            ))}
          </div>
        ) : transactions.length > 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-3"
            data-testid="transactions-list"
          >
            {transactions.map((tx, i) => (
              <motion.div
                key={tx.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-[#0A0A0A] border border-[#27272A] p-4 hover:border-[#3F3F46] transition-colors"
                data-testid={`tx-${tx.id}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-[#121212] rounded flex items-center justify-center flex-shrink-0">
                    {getTypeIcon(tx.type)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono font-bold uppercase">{getTypeLabel(tx.type)}</span>
                      {tx.type === 'swap' && tx.details && (
                        <span className="text-[#52525B] text-sm font-mono">
                          {tx.details.from_coin} → {tx.details.to_coin}
                        </span>
                      )}
                    </div>
                    <p className="text-[#52525B] text-sm font-mono">{formatDate(tx.timestamp)}</p>
                  </div>
                  
                  <div className="text-right">
                    {tx.type === 'swap' && tx.details ? (
                      <>
                        <p className="font-mono text-error">-{tx.amount.toFixed(4)}</p>
                        <p className="font-mono text-success text-sm">+{tx.details.to_amount?.toFixed(4)}</p>
                      </>
                    ) : (
                      <p className="font-mono text-success">+{tx.amount.toLocaleString()}</p>
                    )}
                  </div>
                </div>

                {tx.type === 'swap' && tx.details && (
                  <div className="mt-3 pt-3 border-t border-[#27272A] flex gap-6 text-sm">
                    <div>
                      <span className="text-[#52525B]">Rate: </span>
                      <span className="font-mono">{tx.details.rate?.toFixed(8)}</span>
                    </div>
                    <div>
                      <span className="text-[#52525B]">Fee: </span>
                      <span className="font-mono text-[#F59E0B]">{tx.details.fee?.toFixed(8)}</span>
                    </div>
                  </div>
                )}

                {tx.type === 'coin_creation' && tx.details && (
                  <div className="mt-3 pt-3 border-t border-[#27272A] text-sm">
                    <span className="text-[#52525B]">Created: </span>
                    <span className="font-mono text-[#7000FF]">{tx.details.coin_name} ({tx.details.symbol})</span>
                  </div>
                )}
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#0A0A0A] border border-[#27272A] p-12 text-center"
            data-testid="no-transactions"
          >
            <History size={48} className="mx-auto text-[#52525B] mb-4" />
            <p className="text-[#A1A1AA] mb-2">No transactions yet</p>
            <p className="text-[#52525B] text-sm">Start trading to see your history here</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
