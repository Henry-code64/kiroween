import type { HTMLAttributes } from 'react'

type Props = HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' }

export function Panel({ as: Tag = 'div', className = '', ...rest }: Props) {
  return <Tag className={`panel ${className}`.trim()} {...rest} />
}
