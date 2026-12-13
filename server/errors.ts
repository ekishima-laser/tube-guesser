import type { ApiErrorCode } from '../shared/types.ts'

/** 利用者に理由を返す失敗 */
export class ServiceError extends Error {
  readonly code: ApiErrorCode
  constructor(code: ApiErrorCode, detail: string) {
    super(detail)
    this.code = code
  }
}
