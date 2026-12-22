import { Button, usePuck, type Data } from '@measured/puck';
import { Globe2, Save } from 'lucide-react';

/** Puck's default action does not await an async onPublish callback. */
export function EditorSaveAction({ onSave, onPublish, publishUnavailableReason, pending, databaseMode }: { onSave: (data: Data) => Promise<void>; onPublish?: (data: Data) => void; publishUnavailableReason?: string; pending: boolean; databaseMode: boolean }) {
  const { appState } = usePuck();
  return <div className="flex items-center gap-2">
    <Button type="button" disabled={pending} loading={pending} icon={<Save size={14} aria-hidden="true" />} onClick={() => onSave(appState.data)}>{databaseMode ? 'Save draft' : 'Save changes'}</Button>
    {databaseMode && <span title={publishUnavailableReason} aria-describedby={publishUnavailableReason ? 'editor-publication-status' : undefined}><Button type="button" disabled={pending || !onPublish} icon={<Globe2 size={14} aria-hidden="true" />} onClick={() => onPublish?.(appState.data)}>Publish to site</Button></span>}
  </div>;
}
