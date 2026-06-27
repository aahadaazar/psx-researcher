# 📊 SIP Evaluation Framework (PSX)

## 🎯 Objective

This document defines the evaluation framework for an AI agent to analyze stocks listed on the Pakistan Stock Exchange (PSX) and provide a **verdict** on whether a stock is suitable for a **Systematic Investment Plan (SIP)**.

---

## 🧠 Final Output Format

The agent must return:

- **Verdict**: SIP ✅ / Avoid ❌ / Watchlist ⚠️
- **Confidence Score**: (0–100)
- **Summary**: 3–5 bullet points explaining decision
- **Key Risks**: Bullet points

---

## 📊 Evaluation Variables

### 1. Valuation Metrics

- **P/E Ratio (Price-to-Earnings)**  
  Price per share ÷ Earnings per share  
  → Measures how expensive the stock is relative to earnings

- **P/B Ratio (Price-to-Book)**  
  Market price ÷ Book value per share  
  → Indicates valuation vs company assets

- **Dividend Yield**  
  Annual dividend ÷ Share price  
  → Measures income return

---

### 2. Growth Metrics

- **Revenue Growth (YoY)**  
  Year-over-year increase in revenue  
  → Indicates business expansion

- **EPS Growth**  
  Growth in earnings per share  
  → Core driver of long-term returns

---

### 3. Profitability Metrics

- **Net Profit Margin**  
  Net income ÷ Revenue  
  → Efficiency of converting sales into profit

- **Return on Equity (ROE)**  
  Net income ÷ Shareholder equity  
  → Measures returns generated for shareholders

- **Return on Assets (ROA)**  
  Net income ÷ Total assets  
  → Efficiency in asset utilization

---

### 4. Financial Health

- **Debt-to-Equity Ratio (D/E)**  
  Total debt ÷ Equity  
  → Indicates leverage and risk

- **Interest Coverage Ratio**  
  EBIT ÷ Interest expense  
  → Ability to pay interest

- **Current Ratio**  
  Current assets ÷ Current liabilities  
  → Short-term liquidity

---

### 5. Cash Flow Metrics

- **Free Cash Flow (FCF)**  
  Operating cash flow − CapEx  
  → Real cash generation

- **Operating Cash Flow (OCF)**  
  Cash from core operations  
  → Sustainability of business

---

### 6. Stability & Risk

- **Beta**  
  Volatility relative to market  
  → Risk indicator

- **Earnings Consistency**  
  Stability of profits over multiple years  
  → Critical for SIP

---

### 7. Company Quality

- **Market Share**  
  Share of company in its industry  
  → Competitive strength

- **Management Quality**  
  Track record of leadership  
  → Capital allocation efficiency

---

### 8. Dividend & SIP Indicators

- **Dividend Payout Ratio**  
  % of earnings paid as dividends  
  → Sustainability of payouts

- **Dividend History**  
  Consistency over years  
  → Reliability for long-term investors

---

### 9. PSX-Specific Factors

- **Sector Stability**  
  (e.g., Banks, FMCG > Cyclical sectors)

- **Regulatory Risk**  
  Government exposure or policy dependency

- **Currency Exposure**  
  Sensitivity to PKR depreciation

---

## ⚖️ Decision Logic

### ✅ SIP (Strong Buy for SIP)

- Consistent EPS growth (>10–15%)
- ROE ≥ 15%
- Stable or growing dividends
- Low to moderate debt
- Strong cash flows
- Stable sector

---

### ⚠️ Watchlist

- Mixed signals (growth but high debt OR good valuation but weak growth)
- Cyclical sector exposure
- Inconsistent earnings

---

### ❌ Avoid

- Declining earnings
- High debt + low coverage
- Negative cash flows
- Poor governance signals
- Highly volatile earnings

---

## 🧮 Suggested Weighting (Optional)

| Category         | Weight |
| ---------------- | ------ |
| Growth           | 25%    |
| Profitability    | 20%    |
| Financial Health | 20%    |
| Cash Flow        | 15%    |
| Valuation        | 10%    |
| Stability & Risk | 5%     |
| Qualitative      | 5%     |

---

## 🧠 Agent Instructions

1. Fetch latest financial data (5–10 years if available)
2. Normalize metrics (industry comparison preferred)
3. Score each category
4. Apply weighting
5. Generate verdict
6. Highlight risks explicitly

---

## 📌 Notes

- Prefer long-term consistency over short-term spikes
- Avoid overfitting to valuation alone
- Favor boring, stable businesses for SIP
- Always contextualize with macro (inflation, interest rates, PKR)

---
