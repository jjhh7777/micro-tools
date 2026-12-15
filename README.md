# Micro Tools

Six small, free, privacy-first calculators for freelancers, creators and small operators.
Static HTML, CSS and vanilla JavaScript — no build step, no backend, no dependencies.

**Live site:** https://jjhh7777.github.io/micro-tools/

## Tools

| Page | What it does |
| --- | --- |
| `freelance-rate.html` | Annual take-home target → minimum hourly and day rate, with tax buffer, expenses, weeks off and unpaid admin time |
| `fee-calculator.html` | Sale price → net payout after platform fees, and reverse (net → price), with presets for Stripe, PayPal, Gumroad, Lemon Squeezy, Payhip, Ko-fi and Patreon |
| `mrr-simulator.html` | Starting MRR + new MRR/month + churn → month-by-month projection, steady-state ceiling and SVG chart |
| `kwh-cost.html` | Watts × hours × $/kWh → kWh and cost per day, month and year |
| `roas-calculator.html` | Price, product cost, shipping and payment fees → break-even ROAS and break-even CPA, plus profit or loss on real ad spend, target ROAS and a profit-by-ROAS table |
| `text-cleaner.html` | Trim, collapse, de-duplicate, sort, case-convert and slugify pasted text, with live counts |

Supporting pages: `index.html`, `about.html`, `privacy.html`, `contact.html`, `404.html`,
`sitemap.xml`, `robots.txt`.

## Local preview

```sh
python3 -m http.server 8080
# open http://localhost:8080/
```

## Notes

- Every calculation runs client-side; nothing a visitor types is transmitted or stored.
- Fee presets in `fee-calculator.html` are typical published rates at the time of writing and are
  edited in the `presets` object near the bottom of the file.
- The site contains no analytics, cookies or third-party scripts.
