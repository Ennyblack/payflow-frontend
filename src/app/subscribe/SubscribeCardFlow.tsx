"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useI18n } from "%/@i18n/provider"; // wait, use relative or exact alias
import { api, type ApiPlan, type ApiMandate } from "@/lib/api";
import { chainMandatesFor, chainPlans } from "@/lib/chain";
import { config } from "@/lib/config";
import { payflow } from "@/lib/lazy-payflow";
import { useWallet } from "@/lib/wallet";
import type { TokenMeta } from "@/lib/format";
import { planAvailability } from "@/lib/availability";
import { checkChargeLimit } from "@/lib/subscribe-confirmation";
import { DepositCoverageInput } from "@/components/DepositCoverageInput";
import { LoadingButton } from "@/components/LoadingButton";
import { Notice } from "@/components/ui";

export function SubscribeCardFlow({
  plan,
  metas,
  now,
}: {
  plan: ApiPlan;
  metas: Map<string, TokenMeta>;
  now: number;
}) {
  const { t: tr } = useI18n();
  const { address, networkMismatch, signXdr } = useWallet();
  const [loadingMandates, setLoadingMandates] = useState(false);
  const [cancelledMandate, setCancelledMandate] = useState<ApiMandate | null>(null);
  const [lastAmount, setLastAmount] = useState<string | null>(null);
  const [maxCharges, setMaxCharges] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const walletState = useRef({ address, networkMismatch });
  useEffect(() => {
    walletState.current = { address, networkMismatch };
  }, [address, networkMismatch]);

  const checkCancelledMandate = useCallback(async () => {
    if (!address) {
      setCancelledMandate(null);
      setLastAmount(null);
      return;
    }
    setLoadingMandates(true);
    try {
      let mandates: ApiMandate[] = [];
      const res = await api.mandatesFor(address);
      if (res) {
        mandates = res.mandates;
      } else {
        mandates = await chainMandatesFor(config.readSource, address);
      }
      // Find any cancelled mandate for this plan where subscriber is no longer subscribed
      const match = mandates.find(
        (m) => m.plan_id === plan.id && (m.status === "Cancelled" || m.status === "Ended")
      );
      // Ensure they don't have an active mandate for this plan currently
      const activeMatch = mandates.find(
        (m) => m.plan_id === plan.id && m.status === "Active"
      );

      if (match && !activeMatch) {
        setCancelledMandate(match);
        setLastAmount(match.amount);
      } else {
        setCancelledMandate(null);
        setLastAmount(null);
      }
    } catch {
      setCancelledMandate(null);
      setLastAmount(null);
    } finally {
      setLoadingMandates(false);
    }
  }, [address, plan.id]);

  useEffect(() => {
    void checkCancelledMandate();
  }, [checkCancelledMandate]);

  const availability = planAvailability(plan, now);
  const unavailable = plan.active !== 1 ? "This plan is closed to new subscriptions." : availability.reason;
  const chargeLimitCheck = checkChargeLimit(maxCharges);

  async function handleSubscribeOrReactivate(depositAmount: bigint) {
    if (!address) {
      setError(tr("Connect a wallet first."));
      return;
    }
    if (networkMismatch) {
      setError(tr("Switch your wallet to the correct network first."));
      return;
    }
    if (unavailable) {
      setError(unavailable);
      return;
    }
    if (!chargeLimitCheck.ok) {
      return;
    }
    const limit = chargeLimitCheck.limit;
    setBusy(true);
    setError(null);
    setDone(null);

    try {
      const res = await api.plans();
      const plans = res ? res.plans : await chainPlans(address);
      const latest = plans.find((p) => p.id === plan.id);
      if (!latest || latest.active !== 1) throw new Error(tr("This plan is no longer available."));

      if (walletState.current.address !== address || walletState.current.networkMismatch) {
        throw new Error(tr("Wallet changed. Check your wallet and try again."));
      }

      const tx = await payflow.subscribe(address, plan.id, depositAmount, limit, signXdr);
      setDone(tx);
      await checkCancelledMandate();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (loadingMandates) {
    return <div className="py-4 text-sm text-muted">{tr("Checking subscription history...")}</div>;
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      {done && (
        <Notice tone="success">
          {cancelledMandate ? tr("Successfully re-subscribed!") : tr("Successfully subscribed!")}{ " " }
          <TxLink hash={done} />
        </Notice>
      )}
        <div>
        <label htmlFor={`plan-charge-limit-${plan.id}`} className="block text-sm font-medium">
          {tr("Charge cap (optional)")}
          </label>
          <input
          id={`plan-charge-limit-${plan.id}`}
          type="text"
          className="input mt-1 w-full"
          placeholder={tr("e.g. 12 (leave blank for open-ended)")}
          value={maxCharges}
          onChange={(e) => setMaxCharges(e.target.value)}
          />
        {!chargeLimitCheck.ok && (
          <p className="mt-1 text-xs text-error">{tr(chargeLimitCheck.message)}</p>
        )}
      </div>

      <DepositCoverageInput
        planAmount={plan.amount}
        decimals={7}
        symbol="XLM"
        busy={busy}
        disabled={Boolean(unavailable)}
        onDeposit={handleSubscribeOrReactivate}
        initialAmount={lastAmount ? BigInt(lastAmount) : undefined}
        ctaLabel={cancelledMandate ? tr("Reactivate") : tr("Subscribe")}
      />
    </div>
  );
}
