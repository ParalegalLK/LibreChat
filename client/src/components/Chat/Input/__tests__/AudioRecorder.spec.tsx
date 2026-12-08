import React from 'react';
import { RecoilRoot } from 'recoil';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AudioRecorder from '../AudioRecorder';
import store from '~/store';

type MockButtonProps = React.ComponentProps<'button'> & {
  label?: string;
  variant?: string;
  size?: string;
  shape?: string;
};

jest.mock('@librechat/client', () => ({
  IconButton: ({
    children,
    label,
    variant: _variant,
    size: _size,
    shape: _shape,
    ...props
  }: MockButtonProps) => (
    <button aria-label={label} {...props}>
      {children}
    </button>
  ),
  TooltipAnchor: ({ render }: { render: React.ReactElement }) => render,
  ListeningIcon: () => <span data-testid="listening-icon" />,
  StopRecordingIcon: () => <span data-testid="stop-recording-icon" />,
  Spinner: () => <span data-testid="spinner" />,
}));

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));

const dispatchSpeechShortcut = () => {
  const event = new KeyboardEvent('keydown', {
    shiftKey: true,
    altKey: true,
    code: 'KeyL',
    bubbles: true,
    cancelable: true,
  });

  act(() => window.dispatchEvent(event));
  return event;
};

const renderRecorder = ({
  initialized = true,
  ...props
}: Partial<React.ComponentProps<typeof AudioRecorder>> & { initialized?: boolean } = {}) => {
  const onStart = jest.fn();
  const onStop = jest.fn();

  render(
    <RecoilRoot initializeState={({ set }) => set(store.speechSettingsInitialized, initialized)}>
      <AudioRecorder
        disabled={false}
        isListening={false}
        isLoading={false}
        onStart={onStart}
        onStop={onStop}
        {...props}
      />
    </RecoilRoot>,
  );

  return { onStart, onStop };
};

describe('AudioRecorder', () => {
  it('starts recording from the idle state', () => {
    const { onStart, onStop } = renderRecorder();

    fireEvent.click(screen.getByRole('button', { name: 'com_ui_use_micrphone' }));

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStop).not.toHaveBeenCalled();
    expect(screen.getByTestId('listening-icon')).toBeInTheDocument();
  });

  it('shows a stop square and stops recording while listening', () => {
    const { onStart, onStop } = renderRecorder({ isListening: true });

    const button = screen.getByRole('button', { name: 'com_ui_stop_recording' });
    fireEvent.click(button);

    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('stop-recording-icon')).toBeInTheDocument();
  });

  it('shows loading and blocks starting while idle', () => {
    const { onStart } = renderRecorder({ isLoading: true });

    const button = screen.getByRole('button', { name: 'com_ui_use_micrphone' });

    expect(button).toBeDisabled();
    expect(screen.getByTestId('spinner')).toBeInTheDocument();
    fireEvent.click(button);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('does not disable the stop button while listening', () => {
    const { onStop } = renderRecorder({ disabled: true, isListening: true });

    const button = screen.getByRole('button', { name: 'com_ui_stop_recording' });
    fireEvent.click(button);

    expect(button).not.toBeDisabled();
    expect(onStop).toHaveBeenCalledTimes(1);
  });
});

describe('AudioRecorder speech shortcut', () => {
  it('starts recording from the shortcut', () => {
    const { onStart, onStop } = renderRecorder();

    const event = dispatchSpeechShortcut();

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStop).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('does not start or stop while the control is disabled', () => {
    const { onStart, onStop } = renderRecorder({ disabled: true });

    dispatchSpeechShortcut();

    expect(onStart).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();
  });

  it('does not start before speech settings initialization completes', () => {
    const { onStart } = renderRecorder({ initialized: false });

    dispatchSpeechShortcut();

    expect(onStart).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'com_ui_use_micrphone' })).toBeDisabled();
  });

  it('stops recording from the shortcut', () => {
    const { onStart, onStop } = renderRecorder({ isListening: true });

    dispatchSpeechShortcut();

    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('does not stop from the shortcut while the control is disabled', () => {
    const { onStop } = renderRecorder({ disabled: true, isListening: true });

    dispatchSpeechShortcut();

    expect(onStop).not.toHaveBeenCalled();
  });
});
