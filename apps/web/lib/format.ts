const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })
const usdFormat = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  maximumSignificantDigits: 2,
})

export const formatDate = (iso: string) => dateFormat.format(new Date(iso))
export const formatUsd = (value: number) => usdFormat.format(value)
