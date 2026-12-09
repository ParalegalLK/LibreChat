import { RecoilRoot } from 'recoil';
import { renderHook } from '@testing-library/react';
import { EToolResources } from 'librechat-data-provider';
import useUploadOptions from '../useUploadOptions';

const mockDragDropContext = {
  conversationId: 'convo-1',
  get agentId() {
    return mockAgentId;
  },
  get endpoint() {
    return mockEndpoint;
  },
  endpointType: 'custom',
  useResponsesApi: undefined,
};
const noCapabilities = { fileSearchEnabled: false, codeEnabled: false, contextEnabled: false };
let mockProvider: string | undefined = 'Custom Provider';
/* Saved agent ids carry the `agent_` prefix; anything else reads as ephemeral. */
let mockAgentId: string | undefined = 'agent_saved01';
let mockEndpoint = 'agents';
let mockCapabilities = noCapabilities;
let mockEndpointsConfig: Record<string, { piModelPicker?: boolean }> = {};

jest.mock('~/Providers', () => ({
  useDragDropContext: () => mockDragDropContext,
}));
jest.mock('~/hooks/Agents/useGetAgentsConfig', () => ({
  __esModule: true,
  default: () => ({ agentsConfig: {} }),
}));
jest.mock('~/hooks/Agents/useAgentCapabilities', () => ({
  __esModule: true,
  default: () => mockCapabilities,
}));
jest.mock('~/hooks/Agents/useAgentToolPermissions', () => ({
  __esModule: true,
  default: () => ({ provider: mockProvider, tools: [] }),
}));
jest.mock('~/data-provider', () => ({
  useGetFileConfig: () => ({
    data: jest
      .requireActual('librechat-data-provider')
      .mergeFileConfig({ endpoints: { 'Custom Provider': { legacyFileUploadUX: true } } }),
    isError: false,
    isPaused: false,
    isSuccess: true,
  }),
  useGetEndpointsQuery: () => ({ data: mockEndpointsConfig }),
}));

const render = () => renderHook(() => useUploadOptions(), { wrapper: RecoilRoot });

describe('useUploadOptions endpoint resolution', () => {
  it('applies the agent provider policy rather than the agents entry', () => {
    /* An agent conversation carries endpoint `agents`, but a named custom provider
     * configures its own entry. Reading the conversation endpoint missed it, so a
     * provider that opted into the chooser was treated as unified. */
    mockProvider = 'Custom Provider';

    const { result } = render();

    expect(result.current.isUnifiedMode).toBe(false);
  });

  it('falls back to the conversation endpoint when no provider is resolved', () => {
    mockProvider = undefined;
    mockAgentId = undefined;

    const { result } = render();

    expect(result.current.isUnifiedMode).toBe(true);
  });

  it('withholds resolution until the saved agent provider lands', () => {
    /* Falling back to the agents entry meanwhile reports a settled answer drawn from the
     * wrong record, so an upload routes on a policy the server will not apply. */
    mockProvider = undefined;
    mockAgentId = 'agent_saved01';

    const { result } = render();

    expect(result.current.isConfigResolved).toBe(false);
  });

  it('does not wait on a provider an ephemeral agent will never have', () => {
    mockProvider = undefined;
    mockAgentId = 'ephemeral-convo-1';

    const { result } = render();

    expect(result.current.isConfigResolved).toBe(true);
  });
});

describe('useUploadOptions for Pi endpoints', () => {
  const notes = new File(['notes'], 'notes.txt', { type: 'text/plain' });
  const toolDestinations = [EToolResources.file_search, EToolResources.execute_code, EToolResources.context];

  beforeEach(() => {
    mockProvider = undefined;
    mockAgentId = undefined;
    mockCapabilities = { fileSearchEnabled: true, codeEnabled: true, contextEnabled: true };
  });

  afterEach(() => {
    mockEndpoint = 'agents';
    mockCapabilities = noCapabilities;
    mockEndpointsConfig = {};
  });

  it('offers no file search, code or text destination on an endpoint with the Pi model picker', () => {
    /* A Pi agent reads every attachment itself, so "upload as text" would skip its parser. */
    mockEndpoint = 'Junior Silva';
    mockEndpointsConfig = { 'Junior Silva': { piModelPicker: true } };

    const { result } = render();
    const options = result.current.getOptions([notes]);

    for (const destination of toolDestinations) {
      expect(options).not.toContain(destination);
    }
  });

  it('keeps file search, code and text destinations on other endpoints', () => {
    mockEndpoint = 'Researcher';
    mockEndpointsConfig = { Researcher: {} };

    const { result } = render();

    expect(result.current.getOptions([notes])).toEqual(expect.arrayContaining(toolDestinations));
  });
});
