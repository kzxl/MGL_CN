import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  errorMessage: string
}

/**
 * Error boundary cơ bản — chặn lỗi render ở tầng cao nhất.
 * Khi có lỗi, hiển thị thông báo và nút thử lại thay vì màn hình trắng.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, errorMessage: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled render error:', error, info.componentStack)
  }

  private handleReset = () => {
    window.location.reload()
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center"
        >
          <h1 className="font-heading text-xl font-semibold text-navy">
            Đã xảy ra lỗi khi hiển thị ứng dụng
          </h1>
          <p className="max-w-md text-sm text-text-muted">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex h-12 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Thử lại
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
