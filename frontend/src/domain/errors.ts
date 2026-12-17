export type DomainErrorCode =
  | 'InvalidConfig'
  | 'NonPositiveCurvature'
  | 'NonFiniteGradient'
  | 'NonFiniteValue'
  | 'CurveTooShort'
  | 'ShapeMismatch'
  | 'UnstableGridRatio'
  | 'IllegalTransition';

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
