import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VaultBalanceChart } from "../src/components/VaultBalanceChart";
import { XLM } from "../src/lib/format";

describe("VaultBalanceChart", () => {
  it("renders balance chart and table disclosure", () => {
    render(
      <VaultBalanceChart
        currentBalance={100000000n}
        vaultEvents={[
          { timestamp: Math.floor(Date.now() / 1000) - 86400, type: "deposit", amount: "50000000" },
          { timestamp: Math.floor(Date.now() / 1000) - 43200, type: "charged", amount: "10000000" },
        ]}
        meta={XLM}
      />
    );
    expect(screen.getByText("Vault balance over the last 30 days")).toBeDefined();
    expect(screen.getByText("Show balance history as a table")).toBeDefined();
  });
});
