import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

interface Mandate {
  id: string;
  status: string;
  deposit_amount: number;
  plan_id: string;
}

export const Subscribe: React.FC = () => {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [cancelledMandate, setCancelledMandate] = useState<Mandate | null>(null);
  const [depositAmount, setDepositAmount] = useState<string>('');

  useEffect(() => {
    const checkMandateHistory = async () => {
      try {
        const response = await fetch(`/api/subscribers/me/mandates?plan_id=${planId}`);
        if (response.ok) {
          const mandates: Mandate[] = await response.json();
          const cancelled = mandates.find(
            (m) => m.plan_id === planId && m.status === 'cancelled'
          );
          if (cancelled) {
            setCancelledMandate(cancelled);
            setDepositAmount(cancelled.deposit_amount.toString());
          }
        }
      } catch (error) {
        console.error('Failed to fetch mandate history', error);
      } finally {
        setLoading(false);
      }
    };

    if (planId) {
      checkMandateHistory();
    }
  }, [planId]);

  const handleSubscribeOrReactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/create_mandate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_id: planId,
          deposit_amount: parseFloat(depositAmount),
          reactivation: !!cancelledMandate,
          previous_mandate_id: cancelledMandate?.id,
        }),
      });

      if (response.ok) {
        navigate('/dashboard');
      }
    } catch (error) {
      console.error('Failed to submit mandate', error);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="subscribe-page">
      <h1>{cancelledMandate ? 'Reactivate Subscription' : 'Subscribe to Plan'}</h1>
      <form onSubmit={handleSubscribeOrReactivate}>
        <div>
          <label htmlFor="deposit">Deposit Amount</label>
          <input
            id="deposit"
            type="number"
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
            required
          />
        </div>
        <button type="submit">
          {cancelledMandate ? 'Reactivate' : 'Subscribe'}
        </button>
      </form>
    </div>
  );
};
