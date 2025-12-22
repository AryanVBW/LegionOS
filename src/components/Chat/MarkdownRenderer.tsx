import React, { memo, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  CheckCircle, XCircle, AlertTriangle, Info, Wrench, StopCircle, Key, Settings,
  FileText, Trash2, File, Folder, FolderOpen, ExternalLink, Copy, Check,
  Image, Video, Music, FileCode, Archive, Database, HardDrive, ChevronDown, ChevronRight
} from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

// Icon component for inline rendering
type IconType = 'success' | 'error' | 'warning' | 'info' | 'tool' | 'stop' | 'key' | 'settings' | 'file' | 'trash';

const StatusIcon: React.FC<{ type: IconType }> = ({ type }) => {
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
const EMOJI_MAP: Record<string, IconType> = {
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

// File type categories with their extensions and styling
const FILE_TYPE_CONFIG: Record<string, { extensions: string[]; icon: React.ElementType; color: string; bgColor: string }> = {
  image: {
    extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'ico', 'heic', 'heif', 'tiff'],
    icon: Image,
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
  },
  video: {
    extensions: ['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv', 'm4v'],
    icon: Video,
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
  },
  audio: {
    extensions: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma'],
    icon: Music,
    color: 'text-violet-400',
    bgColor: 'bg-violet-500/10',
  },
  document: {
    extensions: ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'xls', 'xlsx', 'ppt', 'pptx'],
    icon: FileText,
    color: 'text-sky-400',
    bgColor: 'bg-sky-500/10',
  },
  code: {
    extensions: ['js', 'ts', 'jsx', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'go', 'rs', 'rb', 'php', 'swift', 'kt', 'scala', 'html', 'css', 'scss', 'json', 'xml', 'yaml', 'yml', 'md', 'sh', 'bash', 'zsh'],
    icon: FileCode,
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
  },
  archive: {
    extensions: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'dmg', 'iso', 'img'],
    icon: Archive,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
  },
  database: {
    extensions: ['db', 'sqlite', 'sql', 'mdb', 'accdb'],
    icon: Database,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
  },
};

// Get file type info based on extension
const getFileTypeInfo = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';

  for (const [type, config] of Object.entries(FILE_TYPE_CONFIG)) {
    if (config.extensions.includes(ext)) {
      return { type, ...config };
    }
  }

  return {
    type: 'file',
    icon: File,
    color: 'text-slate-400',
    bgColor: 'bg-slate-500/10',
    extensions: [],
  };
};

// Format file size
const formatFileSize = (sizeStr: string): string => {
  const match = sizeStr.match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i);
  if (match) {
    return `${match[1]} ${match[2].toUpperCase()}`;
  }
  return sizeStr;
};

// Extract filename from path
const getFilename = (path: string): string => {
  return path.split('/').pop() || path;
};

// Get directory from path
const getDirectory = (path: string): string => {
  const parts = path.split('/');
  parts.pop();
  return parts.join('/') || '/';
};

// File info interface
interface FileInfo {
  path: string;
  size?: string;
  sizeRange?: string;
  isHighlighted?: boolean;
  category?: string;
}

// Detect file paths with sizes from text
const detectFilePathsFromText = (text: string): { files: FileInfo[]; groups: Map<string, FileInfo[]> } => {
  const files: FileInfo[] = [];
  const groups = new Map<string, FileInfo[]>();

  // Pattern to match file paths with optional size (handles ranges like "186MB - 302MB")
  const pathPattern = /(?:^|\s|•|\*)((?:\/[^\s\-•*]+)+)(?:\s*[-–]\s*([\d.]+\s*(?:B|KB|MB|GB|TB))(?:\s*[-–]\s*([\d.]+\s*(?:B|KB|MB|GB|TB)))?)?/gim;

  let match;
  while ((match = pathPattern.exec(text)) !== null) {
    const path = match[1].trim();
    const size1 = match[2];
    const size2 = match[3];

    // Filter out false positives
    if (
      path.length > 5 &&
      !path.startsWith('//') &&
      !path.includes('http') &&
      path.includes('/') &&
      !path.match(/^\/[a-z]$/i)
    ) {
      const fileInfo: FileInfo = {
        path,
        size: size1 ? formatFileSize(size1) : undefined,
        sizeRange: size2 ? `${formatFileSize(size1)} - ${formatFileSize(size2)}` : undefined,
      };
      files.push(fileInfo);
    }
  }

  return { files, groups };
};

// Check if content has file analysis results
const hasFileAnalysisContent = (content: string): boolean => {
  const indicators = [
    /file.*analysis/i,
    /large files/i,
    /disk space/i,
    /storage/i,
    /\d+\s*(MB|GB|TB)/i,
    /\/Users\/[^\s]+/,
    /\/home\/[^\s]+/,
    /\/var\/[^\s]+/,
  ];
  return indicators.some(pattern => pattern.test(content));
};

// Build regex pattern for all emojis
const EMOJI_PATTERN = new RegExp(`(${Object.keys(EMOJI_MAP).map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');

// Function to replace emojis with icon components in text
const replaceEmojisWithIcons = (text: string, keyPrefix: string = ''): React.ReactNode[] => {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;
  let iconIndex = 0;

  // Reset regex lastIndex
  EMOJI_PATTERN.lastIndex = 0;

  while ((match = EMOJI_PATTERN.exec(text)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    // Add the icon
    const emoji = match[1];
    const iconType = EMOJI_MAP[emoji];
    if (iconType) {
      parts.push(<StatusIcon key={`${keyPrefix}icon-${iconIndex++}`} type={iconType} />);
    } else {
      parts.push(emoji);
    }
    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
};

// Recursively process React children to replace emojis
const processChildren = (children: React.ReactNode, keyPrefix: string = ''): React.ReactNode => {
  if (typeof children === 'string') {
    const parts = replaceEmojisWithIcons(children, keyPrefix);
    return parts.length === 1 && typeof parts[0] === 'string' ? parts[0] : <>{parts}</>;
  }

  if (Array.isArray(children)) {
    return children.map((child, index) => processChildren(child, `${keyPrefix}${index}-`));
  }

  if (React.isValidElement(children)) {
    const element = children as React.ReactElement<{ children?: React.ReactNode }>;
    if (element.props.children) {
      return React.cloneElement(element, {
        ...element.props,
        children: processChildren(element.props.children, keyPrefix)
      });
    }
  }

  return children;
};

// Clickable File Path Component
const ClickableFilePath: React.FC<{ path: string; size?: string; sizeRange?: string }> = memo(({ path, size, sizeRange }) => {
  const [copied, setCopied] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const filename = getFilename(path);
  const directory = getDirectory(path);
  const fileTypeInfo = getFileTypeInfo(filename);
  const IconComponent = fileTypeInfo.icon;

  const handleOpenFile = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await window.electronAPI?.openPath(path);
    } catch (error) {
      console.error('Failed to open file:', error);
    }
  };

  const handleShowInFolder = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      window.electronAPI?.showItemInFolder(path);
    } catch (error) {
      console.error('Failed to show in folder:', error);
    }
  };

  const handleCopyPath = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy path:', error);
    }
  };

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-1 my-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/[0.12] transition-all duration-200 group cursor-pointer"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleOpenFile}
      title={`Click to open: ${path}`}
    >
      {/* File Type Icon */}
      <span className={`flex-shrink-0 p-0.5 rounded ${fileTypeInfo.bgColor}`}>
        <IconComponent className={`w-3 h-3 ${fileTypeInfo.color}`} />
      </span>

      {/* File Name */}
      <span className="text-[10px] font-medium text-white/90 truncate max-w-[200px]">
        {filename}
      </span>

      {/* Size Badge */}
      {(sizeRange || size) && (
        <span className="text-[9px] font-mono text-white/50 bg-white/[0.06] px-1.5 py-0.5 rounded">
          {sizeRange || size}
        </span>
      )}

      {/* Action Buttons - Show on hover */}
      <span className={`flex items-center gap-0.5 transition-opacity duration-200 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
        <button
          onClick={handleShowInFolder}
          className="p-0.5 rounded hover:bg-white/10 text-white/40 hover:text-white/80 transition-colors"
          title="Show in folder"
        >
          <FolderOpen className="w-2.5 h-2.5" />
        </button>
        <button
          onClick={handleCopyPath}
          className="p-0.5 rounded hover:bg-white/10 text-white/40 hover:text-white/80 transition-colors"
          title="Copy path"
        >
          {copied ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
        </button>
      </span>
    </span>
  );
});

ClickableFilePath.displayName = 'ClickableFilePath';

// File Group Card Component
interface FileGroupCardProps {
  title: string;
  files: FileInfo[];
  icon?: React.ElementType;
  isHighlighted?: boolean;
  defaultExpanded?: boolean;
}

const FileGroupCard: React.FC<FileGroupCardProps> = memo(({
  title,
  files,
  icon: GroupIcon = Folder,
  isHighlighted = false,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  if (files.length === 0) return null;

  const handleOpenFile = async (path: string) => {
    try {
      await window.electronAPI?.openPath(path);
    } catch (error) {
      console.error('Failed to open file:', error);
    }
  };

  const handleShowInFolder = (path: string) => {
    try {
      window.electronAPI?.showItemInFolder(path);
    } catch (error) {
      console.error('Failed to show in folder:', error);
    }
  };

  const handleCopyPath = async (path: string, index: number) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (error) {
      console.error('Failed to copy path:', error);
    }
  };

  return (
    <div className={`
      rounded-lg overflow-hidden my-2
      ${isHighlighted
        ? 'bg-amber-500/5 border border-amber-500/20'
        : 'bg-white/[0.02] border border-white/[0.06]'
      }
    `}>
      {/* Group Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 p-2.5 hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-white/40 flex-shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-white/40 flex-shrink-0" />
          )}
          <GroupIcon className={`w-4 h-4 flex-shrink-0 ${isHighlighted ? 'text-amber-400' : 'text-white/60'}`} />
          <span className={`text-[11px] font-semibold truncate ${isHighlighted ? 'text-amber-300' : 'text-white/90'}`}>
            {title}
          </span>
          <span className="text-[9px] text-white/40 bg-white/[0.06] px-1.5 py-0.5 rounded-full">
            {files.length} file{files.length !== 1 ? 's' : ''}
          </span>
        </div>
      </button>

      {/* Group Content */}
      {isExpanded && (
        <div className="px-2 pb-2 space-y-1">
          {files.map((file, index) => {
            const filename = getFilename(file.path);
            const fileTypeInfo = getFileTypeInfo(filename);
            const IconComponent = fileTypeInfo.icon;

            return (
              <div
                key={`${file.path}-${index}`}
                className="group flex items-center gap-2 p-2 rounded-md bg-white/[0.02] border border-white/[0.04] hover:bg-white/[0.05] hover:border-white/[0.08] transition-all duration-200"
              >
                {/* File Type Icon */}
                <div className={`flex-shrink-0 p-1.5 rounded-md ${fileTypeInfo.bgColor}`}>
                  <IconComponent className={`w-3.5 h-3.5 ${fileTypeInfo.color}`} />
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <button
                    onClick={() => handleOpenFile(file.path)}
                    className="text-[10px] font-medium text-white/90 hover:text-white truncate block text-left w-full transition-colors"
                    title={`Open: ${filename}`}
                  >
                    {filename}
                  </button>
                  <button
                    onClick={() => handleShowInFolder(file.path)}
                    className="text-[9px] text-white/40 hover:text-white/60 truncate flex items-center gap-1 transition-colors"
                    title={`Show in folder`}
                  >
                    <Folder className="w-2.5 h-2.5" />
                    <span className="truncate max-w-[180px]">{getDirectory(file.path)}</span>
                  </button>
                </div>

                {/* Size */}
                {(file.sizeRange || file.size) && (
                  <span className="text-[9px] font-mono text-white/50 bg-white/[0.04] px-1.5 py-0.5 rounded flex-shrink-0">
                    {file.sizeRange || file.size}
                  </span>
                )}

                {/* Action Buttons */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <button
                    onClick={() => handleOpenFile(file.path)}
                    className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                    title="Open file"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleShowInFolder(file.path)}
                    className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                    title="Show in folder"
                  >
                    <FolderOpen className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleCopyPath(file.path, index)}
                    className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                    title="Copy path"
                  >
                    {copiedIndex === index ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

FileGroupCard.displayName = 'FileGroupCard';

// Parse content to extract file groups from markdown structure
const parseFileGroups = (content: string): { title: string; files: FileInfo[]; icon: React.ElementType }[] => {
  const groups: { title: string; files: FileInfo[]; icon: React.ElementType }[] = [];

  // Split by headers (bold text followed by colon or markdown headers)
  const sections = content.split(/(?=\*\*[^*]+:\*\*|(?:^|\n)#{1,4}\s+[^\n]+)/gm);

  sections.forEach(section => {
    // Extract header
    const headerMatch = section.match(/^\*\*([^*]+):\*\*|^#{1,4}\s+([^\n]+)/m);
    if (!headerMatch) return;

    const title = (headerMatch[1] || headerMatch[2] || '').trim();
    if (!title) return;

    // Extract files from this section
    const { files } = detectFilePathsFromText(section);

    if (files.length > 0) {
      // Determine icon based on title
      let icon: React.ElementType = Folder;
      const lowerTitle = title.toLowerCase();

      if (lowerTitle.includes('video')) icon = Video;
      else if (lowerTitle.includes('image') || lowerTitle.includes('picture')) icon = Image;
      else if (lowerTitle.includes('audio') || lowerTitle.includes('music')) icon = Music;
      else if (lowerTitle.includes('document') || lowerTitle.includes('pdf')) icon = FileText;
      else if (lowerTitle.includes('code') || lowerTitle.includes('source')) icon = FileCode;
      else if (lowerTitle.includes('archive') || lowerTitle.includes('zip')) icon = Archive;
      else if (lowerTitle.includes('database') || lowerTitle.includes('sql')) icon = Database;
      else if (lowerTitle.includes('cache') || lowerTitle.includes('temp')) icon = Trash2;
      else if (lowerTitle.includes('sdk') || lowerTitle.includes('android')) icon = HardDrive;
      else if (lowerTitle.includes('chromium') || lowerTitle.includes('framework')) icon = Archive;
      else if (lowerTitle.includes('plugin') || lowerTitle.includes('extension')) icon = Wrench;

      groups.push({ title, files, icon });
    }
  });

  return groups;
};

const MarkdownRenderer: React.FC<MarkdownRendererProps> = memo(({ content, className = '' }) => {
  // Detect if this content has file analysis results
  const hasFileContent = useMemo(() => hasFileAnalysisContent(content), [content]);
  const fileGroups = useMemo(() => hasFileContent ? parseFileGroups(content) : [], [content, hasFileContent]);

  // If we have file groups, render them with the enhanced UI
  if (fileGroups.length > 0) {
    // Extract the intro text (before the first file group)
    const introMatch = content.match(/^([\s\S]*?)(?=\*\*[^*]+:\*\*|#{1,4}\s+[^\n]*(?:file|Files))/i);
    const introText = introMatch ? introMatch[1].trim() : '';

    return (
      <div className={`markdown-content ${className}`}>
        {/* Render intro text with standard markdown */}
        {introText && (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => (
                <p className="text-[11px] leading-relaxed text-white/90 my-1">
                  {processChildren(children)}
                </p>
              ),
              strong: ({ children }) => (
                <strong className="font-semibold text-white">
                  {processChildren(children)}
                </strong>
              ),
            }}
          >
            {introText}
          </ReactMarkdown>
        )}

        {/* Render file groups with enhanced UI */}
        <div className="space-y-2 mt-2">
          {fileGroups.map((group, index) => (
            <FileGroupCard
              key={`${group.title}-${index}`}
              title={group.title}
              files={group.files}
              icon={group.icon}
              defaultExpanded={index < 3}
            />
          ))}
        </div>
      </div>
    );
  }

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

          // Paragraphs with emoji replacement
          p: ({ children }) => (
            <p className="text-[11px] leading-relaxed text-white/90 my-1">
              {processChildren(children)}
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
              {processChildren(children)}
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

          // Strong/Bold with emoji replacement
          strong: ({ children }) => (
            <strong className="font-semibold text-white">
              {processChildren(children)}
            </strong>
          ),

          // Emphasis/Italic with emoji replacement
          em: ({ children }) => (
            <em className="italic text-white/90">
              {processChildren(children)}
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
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

MarkdownRenderer.displayName = 'MarkdownRenderer';

export default MarkdownRenderer;
