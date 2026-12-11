/** Turns string literals into `string`, keeping the shape. uz and ru must match en exactly. */
export type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? Widen<U>[] : { [K in keyof T]: Widen<T[K]> }

import type enCore from './en/core'
export type Core = Widen<typeof enCore>
