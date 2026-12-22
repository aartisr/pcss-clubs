import React from 'react';
import type { Data } from '@measured/puck';
import { publicRenderers } from './publicRenderers';
import { PAGE_BLOCK_TYPES } from './pageModel';

/** Render this site's flat Puck blocks without loading the editor runtime on public pages. */
export function PublicPageRenderer({ data }: { data: Data }) {
  return <>{data.content.map((block) => {
    if (!PAGE_BLOCK_TYPES.includes(block.type as typeof PAGE_BLOCK_TYPES[number])) return null;
    const render = publicRenderers[block.type as keyof typeof publicRenderers] as unknown as ((props: Record<string, unknown>) => React.ReactNode) | undefined;
    if (!render) return null;
    return <React.Fragment key={block.props.id}>{render(block.props)}</React.Fragment>;
  })}</>;
}
