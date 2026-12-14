import React from 'react';
import { AlertTriangle, RotateCcw, Bug } from 'lucide-react';
import { recordAutomaticIssue } from '../utils/diagnosticsService';
import { Button } from './ui/Primitives';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  scopeName?: string;
  onOpenIssueCentre?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  recordedIssueId?: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      recordedIssueId: undefined,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected UI component failure',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    try {
      const res = recordAutomaticIssue({
        title: `UI Component Crash (${this.props.scopeName || 'Application'})`,
        description: error?.message || 'A React view crashed while rendering.',
        category: 'ui_component',
        severity: 'critical',
        module: this.props.scopeName || 'ReactErrorBoundary',
        operation: 'render',
        affectedComponent: this.props.scopeName || 'AppView',
        stackTrace: error?.stack,
        technicalDetails: info?.componentStack?.slice(0, 1500),
      });
      this.setState({ recordedIssueId: res.issue.id });
    } catch {
      // Never cascade inside ErrorBoundary
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="ft-card rounded-3xl p-6 sm:p-8 max-w-xl mx-auto my-8 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#FB7185] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-base sm:text-lg font-display font-bold text-[#111827] dark:text-[#F8FAFC]">
                A view encountered an unexpected error
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed">
                Your financial records remain stored locally. FinTrack recorded this event in the Issue Centre
                {this.state.recordedIssueId ? ` (${this.state.recordedIssueId})` : ''}.
              </p>
              <p className="text-xs font-mono-numbers font-bold text-[#DC2626] dark:text-[#FB7185] pt-1 break-words">
                {this.state.errorMessage}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <Button
              variant="primary"
              size="md"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recover View</span>
            </Button>
            {this.props.onOpenIssueCentre && (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  this.props.onOpenIssueCentre?.();
                }}
              >
                <Bug className="w-4 h-4 text-[#C9A24E]" />
                <span>Inspect in Issue Centre</span>
              </Button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
