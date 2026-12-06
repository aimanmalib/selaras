# Judge path

Selaras, an entry for **Agents Open for Business** (Loops House × Celo), Agent Vault track. Each step says what you should see.
None of them needs a wallet or an account.

## 1. One run in the browser (about 2 minutes)

1. Open <https://selaras.sasateguh.com/cuba>.
2. Press **Run it on the demo shop**.
3. You should see six steps fill in, one after another:
   - **Price check:** the read's price over x402, under the card's per-payment rule.
   - **Payment on Celo:** a new payment with its hash, or the last paid read with a Celoscan link, or "No paid read yet".
   - **Proposal:** a notice in Malay and English, built by a fixed template (the demo shop never calls the model).
   - **Sign-in through the vault:** how many vault tokens filled the sign-in, and the hash of the agent's screenshot after it,
     which is black.
   - **Check the public site:** the public settings show the new notice in both languages.
   - **Spending rule test:** Agent Vault's last recorded answer to a rule test, with its date and a link to `/bukti`. On
     6 Dec 2026 (19:05 UTC) that is a `limit_reached` refusal of a USD 0.019 payment
     ([Agent Vault's answer](https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-38-459Z.json)).
4. The page says which vault driver ran. "Simulated vault (fake driver)" means a copy of the demo shop admin and synthetic sign-in
   values made for that run only. With the real Agent Vault driver the notice also shows on
   <https://selaras.sasateguh.com/contoh>.

## 2. The ledger and the proof page

- <https://selaras.sasateguh.com/lejar>: Celo mainnet rows only. Every payment links to Celoscan: the USD 0.005 read and the
  USD 0.007 spending-rule test, both paid from the Agent Vault wallet. `?rangkaian=testnet` shows sandbox rows, which never count as proof.
- <https://selaras.sasateguh.com/bukti>: the six track requirements (T1 to T6) and the general rules, each "Recorded" with a link
  or "Not yet recorded"; T6 links the public X post. The `#had` section shows the spending rule and any refusal (none so far).
- <https://selaras.sasateguh.com/agent.json>: the agent's ERC-8004 registration file.

## 3. The code, with Node 22

```sh
git clone https://github.com/aimanmalib/selaras.git
cd selaras
npm ci
npm test
npm run verify
```

You should see the unit tests pass, then `verify` print one line per check against Celo mainnet: `PASS`, `FAIL` or `PENDING`.
Before the agent is registered it prints `PENDING identity: not registered yet`.

## 4. The whole app on your machine, Docker only

```sh
demo/run.sh
```

It builds the image from `deploy/Dockerfile` and serves the dashboard and the demo shop on <http://localhost:8080>. This is a
simulation with no keys: the fake vault driver, no payment, no signature and no real website. `SELARAS_DEMO_CHECK=1 demo/run.sh`
opens the main pages once, prints their status codes and stops.

## Where the track requirements live in the code

| Requirement | Code |
|---|---|
| T1 sign-in through Agent Vault | `src/peti/agentvault.ts`, `src/laman/pandu.ts` |
| T2 x402 payment | `src/bayar/` |
| T3 spending limit | `config/bajet.json`, `src/bayar/ukur-had.ts` |
| T4 never sees the password or card | `src/peti/sesi.ts`, `test/tiada-rahsia.test.ts`, `test/peti-kontrak.test.ts` |
| T5 ERC-8004 identity | `src/rantaian/identiti.ts`, `src/rantaian/daftar-arahan.ts` |
| Attribution tag | `mayTransact()` in `src/config.ts` |
