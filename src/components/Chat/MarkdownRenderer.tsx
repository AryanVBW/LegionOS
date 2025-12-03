import React, { memo, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { CheckCircle, XCircle, AlertTriangle, Info, Wrench, StopCircle, Key, Settings, FileText, Trash2 } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

// Icon component for inline rendering
const StatusIcon: React.FC<{ type: 'success' | 'error' | 'warning' | 'info' | 'tool' | 'stop' | 'key' | 'settings' | 'file' | 'trash' }> = ({ type }) => {
  const iconClass = "inline-block w-3.5 h-3.5 align-text-bottom mr-0.5";
  switch (type) {
    case 'success':
      return <CheckCircle className={`${iconClass} text-green-400`} />;
    case 'error':
      return <XCircle className={`${iconClass} text-red-400`} />;
    case 'warning':
      return <AlertTriangle className={`${iconClass} text-yellow-400`} />;
    case 'info':
      return <Info className={`${iconClass} text-blue-400`} />;
    case 'tool':
      return <Wrench className={`${iconClass} text-purple-400`} />;
    case 'stop':
      return <StopCircle className={`${iconClass} text-orange-400`} />;
    case 'key':
      return <Key className={`${iconClass} text-yellow-400`} />;
    case 'settings':
      return <Settings className={`${iconClass} text-gray-400`} />;
    case 'file':
      return <FileText className={`${iconClass} text-blue-300`} />;
    case 'trash':
      return <Trash2 className={`${iconClass} text-red-300`} />;
    default:
      return null;
  }
};

// Map emojis to icon types
const EMOJI_MAP: Record<string, 'success' | 'error' | 'warning' | 'info' | 'tool' | 'stop' | 'key' | 'settings' | 'file' | 'trash'> = {
  '✅': 'success',
  '❌': 'error',
  '⚠️': 'warning',
  'ℹ️': 'info',
  '🔧': 'tool',
  '⏹️': 'stop',
  '🔑': 'key',
  '⚙️': 'settings',
  '📝': 'file',
  '🗑️': 'trash',
};

// Placeholder markers for emoji replacement
const EMOJI_PLACEHOLDER_PREFIX = '___ICON_';
const EMOJI_PLACEHOLDER_SUFFIX = '___';

const MarkdownRenderer: React.FC<MarkdownRendererProps> = memo(({ content, className = '' }) => {
  // Preprocess content to replace emojis with placeholders
  const processedContent = useMemo(() => {
    let result = content;
    Object.keys(EMOJI_MAP).forEach((emoji, index) => {
      const placeholder = `${EMOJI_PLACEHOLDER_PREFIX}${index}${EMOJI_PLACEHOLDER_SUFFIX}`;
      result = result.split(emoji).join(placeholder);
    });
    return result;
  }, [content]);

  // Function to render text with icon replacements
  const renderTextWithIcons = (text: string): React.ReactNode => {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    const regex = new RegExp(`${EMOJI_PLACEHOLDER_PREFIX}(\\d+)${EMOJI_PLACEHOLDER_SUFFIX}`, 'g');
    let match;

    while ((match = regex.exec(text)) !== null) {
      // Add text before the match
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }
      // Add the icon
      const emojiIndex = parseInt(match[1], 10);
      const emoji = Object.keys(EMOJI_MAP)[emojiIndex];
      const iconType = EMOJI_MAP[emoji];
      parts.push(<StatusIcon key={`icon-${match.index}`} type={iconType} />);
      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }

    return parts.length > 0 ? parts : text;
  };

  return (
    <div className={`markdown-content ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
      components={{
        // Code blocks with syntax highlighting
        code({ node, inline, className, children, ...props }: any) {
          const match = /language-(\w+)/.exec(className || '');
          const language = match ? match[1] : '';
          
          if (!inline && language) {
            return (
              <div className="relative group my-2">
                <div className="absolute top-0 right-0 px-2 py-0.5 text-[9px] text-white/40 bg-white/5 rounded-bl font-mono">
                  {language}
                </div>
                <SyntaxHighlighter
                  style={oneDark as any}
                  language={language}
                  PreTag="div"
                  customStyle={{
                    margin: 0,
                    padding: '12px',
                    paddingTop: '20px',
                    borderRadius: '6px',
                    fontSize: '10px',
                    lineHeight: '1.4',
                    background: 'rgba(0, 0, 0, 0.4)',
                  }}
                  {...props}
                >
                  {String(children).replace(/\n$/, '')}
                </SyntaxHighlighter>
              </div>
            );
          }
          
          // Inline code or code without language
          if (!inline) {
            return (
              <pre className="bg-black/40 rounded-md p-2 my-2 overflow-x-auto text-[10px]">
                <code className="text-white/90 font-mono" {...props}>
                  {children}
                </code>
              </pre>
            );
          }
          
          return (
            <code 
              className="bg-white/10 text-blue-300 px-1 py-0.5 rounded text-[10px] font-mono" 
              {...props}
            >
              {children}
            </code>
          );
        },
        
        // Headings
        h1: ({ children }) => (
          <h1 className="text-sm font-bold text-white mt-3 mb-1.5 border-b border-white/10 pb-1">
            {children}
          </h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-[12px] font-bold text-white mt-2.5 mb-1">
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-[11px] font-semibold text-white mt-2 mb-1">
            {children}
          </h3>
        ),
        h4: ({ children }) => (
          <h4 className="text-[11px] font-medium text-white/90 mt-1.5 mb-0.5">
            {children}
          </h4>
        ),
        
        // Paragraphs
        p: ({ children }) => (
          <p className="text-[11px] leading-relaxed text-white/90 my-1">
            {children}
          </p>
        ),
        
        // Lists
        ul: ({ children }) => (
          <ul className="list-disc list-inside my-1.5 space-y-0.5 text-[11px] text-white/90 pl-1">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="list-decimal list-inside my-1.5 space-y-0.5 text-[11px] text-white/90 pl-1">
            {children}
          </ol>
        ),
        li: ({ children }) => (
          <li className="text-[11px] leading-relaxed">
            {children}
          </li>
        ),
        
        // Links
        a: ({ href, children }) => (
          <a 
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
            onClick={(e) => {
              e.preventDefault();
              if (href) window.electronAPI?.openExternal(href);
            }}
          >
            {children}
          </a>
        ),
        
        // Blockquotes
        blockquote: ({ children }) => (
          <blockquote className="border-l-2 border-blue-500/50 pl-2 my-1.5 text-white/70 italic text-[10px]">
            {children}
          </blockquote>
        ),
        
        // Tables
        table: ({ children }) => (
          <div className="overflow-x-auto my-2">
            <table className="min-w-full text-[10px] border-collapse">
              {children}
            </table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-white/5">
            {children}
          </thead>
        ),
        th: ({ children }) => (
          <th className="px-2 py-1 text-left font-semibold text-white/90 border-b border-white/10">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="px-2 py-1 text-white/80 border-b border-white/5">
            {children}
          </td>
        ),
        
        // Horizontal rule
        hr: () => (
          <hr className="border-white/10 my-2" />
        ),
        
        // Strong/Bold
        strong: ({ children }) => (
          <strong className="font-semibold text-white">
            {children}
          </strong>
        ),
        
        // Emphasis/Italic
        em: ({ children }) => (
          <em className="italic text-white/90">
            {children}
          </em>
        ),
        
        // Strikethrough
        del: ({ children }) => (
          <del className="line-through text-white/50">
            {children}
          </del>
        ),
        
        // Images
        img: ({ src, alt }) => (
          <img 
            src={src} 
            alt={alt || ''} 
            className="max-w-full h-auto rounded my-1.5"
            loading="lazy"
          />
        ),
        
        // Text nodes - replace emoji placeholders with icons
        text: ({ children }) => {
          if (typeof children === 'string') {
            return <>{renderTextWithIcons(children)}</>;
          }
          return <>{children}</>;
        },
      }}
    >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
});

MarkdownRenderer.displayName = 'MarkdownRenderer';

export default MarkdownRenderer;
