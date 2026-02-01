import type { DocumentItem } from './types';

interface DocumentsPanelProps {
  documents: DocumentItem[];
  full?: boolean;
}

export function DocumentsPanel({ documents, full }: DocumentsPanelProps) {
  return (
    <div className={`card documents-panel ${full ? 'full' : ''}`}>
      <h2>OpenClaw 输出文档</h2>
      <p className="desc">
        此处将展示 OpenClaw 生成或写入的文档、截图、导出文件等。当前为占位，后续可从 R2 / 容器同步。
      </p>
      {documents.length === 0 ? (
        <div className="empty-state">
          <p>暂无文档</p>
          <p className="hint">与 OpenClaw 对话并让其创建文件、截图后，会在此列出。</p>
        </div>
      ) : (
        <ul className="document-list">
          {documents.map((doc) => (
            <li key={doc.id}>
              {doc.url ? (
                <a href={doc.url} target="_blank" rel="noopener noreferrer">
                  {doc.title}
                </a>
              ) : (
                <span>{doc.title}</span>
              )}
              <span className="meta">{doc.type} · {doc.updated_at}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
