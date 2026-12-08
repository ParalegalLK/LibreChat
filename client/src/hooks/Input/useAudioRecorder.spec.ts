import { act, renderHook } from '@testing-library/react';
import useAudioRecorder from './useAudioRecorder';

let mockSpeechToTextEndpoint = 'browser';
let mockSetText: ((text: string) => void) | undefined;

const mockStartRecording = jest.fn();
const mockStopRecording = jest.fn();
const mockCancelRecording = jest.fn();
const mockSetValue = jest.fn();
const mockReset = jest.fn();
const mockGetValues = jest.fn(() => 'existing draft');
const mockAsk = jest.fn(() => true);

jest.mock('@librechat/client', () => ({
  useToastContext: () => ({ showToast: jest.fn() }),
}));

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));

jest.mock('./useGetAudioSettings', () => ({
  __esModule: true,
  default: () => ({ speechToTextEndpoint: mockSpeechToTextEndpoint }),
}));

jest.mock('./useSpeechToText', () => ({
  __esModule: true,
  default: (setText: (text: string) => void) => {
    mockSetText = setText;
    return {
      isListening: true,
      isLoading: false,
      audioStream: null,
      startRecording: mockStartRecording,
      stopRecording: mockStopRecording,
      cancelRecording: mockCancelRecording,
    };
  },
}));

const renderRecorder = () =>
  renderHook(() =>
    useAudioRecorder({
      ask: mockAsk as never,
      methods: {
        setValue: mockSetValue,
        reset: mockReset,
        getValues: mockGetValues,
      } as never,
      isSubmitting: false,
    }),
  );

describe('useAudioRecorder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSpeechToTextEndpoint = 'browser';
    mockSetText = undefined;
  });

  it('preserves the existing draft when recording starts', () => {
    const { result } = renderRecorder();

    act(() => result.current.startRecording());
    act(() => mockSetText?.('transcript'));

    expect(mockStartRecording).toHaveBeenCalledTimes(1);
    expect(mockSetValue).toHaveBeenCalledWith('text', 'existing draft transcript', {
      shouldValidate: true,
    });
  });

  it('restores the draft and discards the audio when recording is cancelled', () => {
    const { result } = renderRecorder();

    act(() => result.current.startRecording());
    act(() => mockSetText?.('partial transcript'));
    act(() => result.current.cancelRecording());

    expect(mockCancelRecording).toHaveBeenCalledTimes(1);
    expect(mockSetValue).toHaveBeenLastCalledWith('text', 'existing draft', {
      shouldValidate: true,
    });
    expect(mockAsk).not.toHaveBeenCalled();
  });

  it('stops the recorder', () => {
    const { result } = renderRecorder();

    act(() => result.current.stopRecording());

    expect(mockStopRecording).toHaveBeenCalledTimes(1);
  });
});
