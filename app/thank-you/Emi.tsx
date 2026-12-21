'use client'
import { useState } from 'react'
export default function Emi({
  summaryShown,
  price,
  charges,
}: {
  summaryShown?: boolean
  price: number | null
  charges: (number | null)[]
}) {
  const [rate, setRate] = useState(8.5),
    [years, setYears] = useState(20),
    [loan, setLoan] = useState(Math.round((price || 0) * 0.8))
  const r = rate / 1200,
    n = years * 12
  return (
    <section className="space-y-3 rounded-xl border p-4">
      {!summaryShown && (
        <>
          <h2 className="font-bold">Estimated costs and EMI</h2>
          <p>
            Base price{' '}
            {price ? '₹' + price.toLocaleString('en-IN') : 'on request'}
          </p>
          {charges.map((v, i) => (
            <p key={i}>
              {
                [
                  'GST',
                  'Stamp duty',
                  'Maintenance',
                  'Legal fees',
                  'Government charges',
                  'Other charges',
                ][i]
              }{' '}
              —{' '}
              {v == null ? 'To be confirmed' : '₹' + v.toLocaleString('en-IN')}
            </p>
          ))}
          <p>
            Estimated total with known charges ₹
            {(
              (price || 0) +
              charges.reduce<number>((sum, c) => sum + Number(c || 0), 0)
            ).toLocaleString('en-IN')}
            .{' '}
            {charges.some((c) => c == null) &&
              'Some charges are still unconfirmed.'}
          </p>
        </>
      )}
      <p>Adjust these example loan assumptions.</p>
      {[loan, rate, years].map((v, i) => (
        <label key={i} className="block">
          {['Loan amount (₹)', 'Annual interest (%)', 'Years'][i]}
          <input
            className="block w-full rounded-lg border p-2"
            type="number"
            min="0"
            step="any"
            value={v}
            onChange={(e) =>
              [setLoan, setRate, setYears][i](Number(e.target.value))
            }
          />
        </label>
      ))}
      {n > 0 && loan > 0 && r >= 0 && (
        <strong>
          Estimated monthly EMI ₹
          {Math.round(
            r ? (loan * r) / (1 - (1 + r) ** -n) : loan / n,
          ).toLocaleString('en-IN')}
        </strong>
      )}
    </section>
  )
}
