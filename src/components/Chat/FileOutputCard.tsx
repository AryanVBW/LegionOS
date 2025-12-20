import React, { memo, useState } from 'react';
import {
  File,
  Folder,
  FolderOpen,
  ExternalLink,
  Copy,
  Check,
  HardDrive,
  Image,
  Video,
  Music,
  FileText,
  FileCode,
  Archive,
  Database,
  ChevronDown,
  ChevronRight,
  Star,
} from 'lucide-react';

// File type categories with their extensions and colors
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
const formatFileSize = (bytes: number | string): string => {
  const size = typeof bytes === 'string' ? parseFloat(bytes) : bytes;
  if (isNaN(size)) return '';
  
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let unitIndex = 0;
  let formattedSize = size;
  
  while (formattedSize >= 1024 && unitIndex < units.length - 1) {
    formattedSize /= 1024;
    unitIndex++;
  }
  
  return `${formattedSize.toFixed(unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
};

// Parse size string like "173MB" or "2.1GB"
const parseSizeString = (sizeStr: string): string => {
  const match = sizeStr.match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i);
  if (match) {
    return `${match[1]} ${match[2].toUpperCase()}`;
  }
  return sizeStr;
};

// Truncate path for display
const truncatePath = (path: string, maxLength: number = 50): { display: string; isTruncated: boolean } => {
  if (path.length <= maxLength) {
    return { display: path, isTruncated: false };
  }
  
  const parts = path.split('/');
  const filename = parts.pop() || '';
  
  if (filename.length >= maxLength - 10) {
    return { 
      display: '.../' + filename.slice(-(maxLength - 4)), 
      isTruncated: true 
    };
  }
  
  const remaining = maxLength - filename.length - 4;
  const prefix = parts.slice(0, 2).join('/');
  
  if (prefix.length < remaining) {
    return { 
      display: prefix + '/.../' + filename, 
      isTruncated: true 
    };
  }
  
  return { 
    display: '.../' + filename, 
    isTruncated: true 
  };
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

export interface FileInfo {
  path: string;
  size?: string | number;
  type?: string;
  isHighlighted?: boolean;
  category?: string;
  description?: string;
}

interface FileItemProps {
  file: FileInfo;
  isCompact?: boolean;
}

const FileItem: React.FC<FileItemProps> = memo(({ file, isCompact = false }) => {
  const [copied, setCopied] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  
  const filename = getFilename(file.path);
  const directory = getDirectory(file.path);
  const fileTypeInfo = getFileTypeInfo(filename);
  const IconComponent = fileTypeInfo.icon;
  const { display: truncatedPath, isTruncated } = truncatePath(file.path, isCompact ? 40 : 60);
  
  const handleOpenFile = async () => {
    try {
      await window.electronAPI?.openPath(file.path);
    } catch (error) {
      console.error('Failed to open file:', error);
    }
  };
  
  const handleShowInFolder = () => {
    try {
      window.electronAPI?.showItemInFolder(file.path);
    } catch (error) {
      console.error('Failed to show in folder:', error);
    }
  };
  
  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(file.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy path:', error);
    }
  };
  
  const sizeDisplay = file.size 
    ? (typeof file.size === 'number' ? formatFileSize(file.size) : parseSizeString(file.size))
    : null;

  return (
    <div
      className={`
        group relative flex items-center gap-2 p-2 rounded-lg transition-all duration-200
        ${file.isHighlighted 
          ? 'bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15' 
          : 'bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-white/[0.1]'
        }
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* File Type Icon */}
      <div className={`flex-shrink-0 p-1.5 rounded-md ${fileTypeInfo.bgColor}`}>
        <IconComponent className={`w-3.5 h-3.5 ${fileTypeInfo.color}`} />
      </div>
      
      {/* File Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          {file.isHighlighted && (
            <Star className="w-3 h-3 text-amber-400 flex-shrink-0" fill="currentColor" />
          )}
          <button
            onClick={handleOpenFile}
            className="text-[10px] font-medium text-white/90 hover:text-white truncate text-left transition-colors"
            title={`Open: ${filename}`}
          >
            {filename}
          </button>
        </div>
        
        {!isCompact && (
          <div className="flex items-center gap-2 mt-0.5">
            <button
              onClick={handleShowInFolder}
              className="text-[9px] text-white/40 hover:text-white/60 truncate transition-colors flex items-center gap-1"
              title={`Show in folder: ${directory}`}
            >
              <Folder className="w-2.5 h-2.5" />
              {isTruncated ? truncatedPath : directory}
            </button>
          </div>
        )}
        
        {file.description && (
          <p className="text-[9px] text-white/50 mt-0.5 truncate">{file.description}</p>
        )}
      </div>
      
      {/* Metadata */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {sizeDisplay && (
          <span className="text-[9px] font-mono text-white/50 bg-white/[0.04] px-1.5 py-0.5 rounded">
            {sizeDisplay}
          </span>
        )}
        
        {file.type && (
          <span className="text-[9px] text-white/40 uppercase tracking-wider">
            {file.type}
          </span>
        )}
      </div>
      
      {/* Action Buttons - Show on hover */}
      <div className={`
        flex items-center gap-1 transition-opacity duration-200
        ${isHovered ? 'opacity-100' : 'opacity-0'}
      `}>
        <button
          onClick={handleOpenFile}
          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
          title="Open file"
        >
          <ExternalLink className="w-3 h-3" />
        </button>
        <button
          onClick={handleShowInFolder}
          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
          title="Show in folder"
        >
          <FolderOpen className="w-3 h-3" />
        </button>
        <button
          onClick={handleCopyPath}
          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
          title="Copy path"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
        </button>
      </div>
    </div>
  );
});

FileItem.displayName = 'FileItem';

interface FileGroupProps {
  title: string;
  files: FileInfo[];
  icon?: React.ElementType;
  defaultExpanded?: boolean;
  isHighlighted?: boolean;
}

const FileGroup: React.FC<FileGroupProps> = memo(({ 
  title, 
  files, 
  icon: GroupIcon = Folder,
  defaultExpanded = true,
  isHighlighted = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  
  if (files.length === 0) return null;
  
  const totalSize = files.reduce((acc, file) => {
    if (typeof file.size === 'number') return acc + file.size;
    return acc;
  }, 0);

  return (
    <div className={`
      rounded-lg overflow-hidden
      ${isHighlighted 
        ? 'bg-amber-500/5 border border-amber-500/20' 
        : 'bg-white/[0.02] border border-white/[0.05]'
      }
    `}>
      {/* Group Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 p-2 hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {isExpanded ? (
            <ChevronDown className="w-3 h-3 text-white/40 flex-shrink-0" />
          ) : (
            <ChevronRight className="w-3 h-3 text-white/40 flex-shrink-0" />
          )}
          <GroupIcon className={`w-3.5 h-3.5 flex-shrink-0 ${isHighlighted ? 'text-amber-400' : 'text-white/60'}`} />
          <span className={`text-[10px] font-semibold truncate ${isHighlighted ? 'text-amber-300' : 'text-white/80'}`}>
            {title}
          </span>
          <span className="text-[9px] text-white/40 bg-white/[0.05] px-1.5 py-0.5 rounded-full">
            {files.length}
          </span>
        </div>
        {totalSize > 0 && (
          <span className="text-[9px] font-mono text-white/40 flex-shrink-0">
            {formatFileSize(totalSize)}
          </span>
        )}
      </button>
      
      {/* Group Content */}
      {isExpanded && (
        <div className="p-2 pt-0 space-y-1.5">
          {files.map((file, index) => (
            <FileItem key={`${file.path}-${index}`} file={file} />
          ))}
        </div>
      )}
    </div>
  );
});

FileGroup.displayName = 'FileGroup';

export interface FileOutputCardProps {
  title?: string;
  description?: string;
  files?: FileInfo[];
  groups?: { title: string; files: FileInfo[]; icon?: React.ElementType; isHighlighted?: boolean }[];
  showSummary?: boolean;
  isSuccess?: boolean;
  isWarning?: boolean;
}

const FileOutputCard: React.FC<FileOutputCardProps> = memo(({
  title,
  description,
  files = [],
  groups = [],
  showSummary = true,
  isSuccess = false,
  isWarning = false,
}) => {
  const allFiles = [...files, ...groups.flatMap(g => g.files)];
  const totalCount = allFiles.length;
  const highlightedCount = allFiles.filter(f => f.isHighlighted).length;
  
  const totalSize = allFiles.reduce((acc, file) => {
    if (typeof file.size === 'number') return acc + file.size;
    return acc;
  }, 0);

  if (totalCount === 0) return null;

  return (
    <div className={`
      rounded-xl overflow-hidden my-2
      ${isSuccess 
        ? 'bg-emerald-500/5 border border-emerald-500/20' 
        : isWarning 
          ? 'bg-amber-500/5 border border-amber-500/20'
          : 'bg-white/[0.02] border border-white/[0.06]'
      }
    `}>
      {/* Header */}
      {(title || showSummary) && (
        <div className="flex items-center justify-between p-3 border-b border-white/[0.05]">
          <div className="flex items-center gap-2">
            <HardDrive className={`w-4 h-4 ${isSuccess ? 'text-emerald-400' : isWarning ? 'text-amber-400' : 'text-white/60'}`} />
            <div>
              {title && (
                <h4 className={`text-[11px] font-semibold ${isSuccess ? 'text-emerald-300' : isWarning ? 'text-amber-300' : 'text-white/90'}`}>
                  {title}
                </h4>
              )}
              {description && (
                <p className="text-[9px] text-white/50 mt-0.5">{description}</p>
              )}
            </div>
          </div>
          
          {showSummary && (
            <div className="flex items-center gap-3 text-[9px] text-white/50">
              <span>{totalCount} file{totalCount !== 1 ? 's' : ''}</span>
              {highlightedCount > 0 && (
                <span className="flex items-center gap-1 text-amber-400">
                  <Star className="w-2.5 h-2.5" fill="currentColor" />
                  {highlightedCount} important
                </span>
              )}
              {totalSize > 0 && (
                <span className="font-mono">{formatFileSize(totalSize)}</span>
              )}
            </div>
          )}
        </div>
      )}
      
      {/* Content */}
      <div className="p-2 space-y-2">
        {/* Ungrouped files */}
        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((file, index) => (
              <FileItem key={`${file.path}-${index}`} file={file} />
            ))}
          </div>
        )}
        
        {/* Grouped files */}
        {groups.map((group, index) => (
          <FileGroup
            key={`${group.title}-${index}`}
            title={group.title}
            files={group.files}
            icon={group.icon}
            isHighlighted={group.isHighlighted}
          />
        ))}
      </div>
    </div>
  );
});

FileOutputCard.displayName = 'FileOutputCard';

// Utility function to detect and parse file paths from text
export const detectFilePaths = (text: string): FileInfo[] => {
  const files: FileInfo[] = [];
  
  // Pattern to match Unix-style absolute paths with optional size
  // Matches: /path/to/file - 100MB or /path/to/file (100MB) or just /path/to/file
  const pathPattern = /(?:^|\s)(\/(?:[^\s\-\(\)]+\/)*[^\s\-\(\)]+)(?:\s*[-–]\s*([\d.]+\s*(?:B|KB|MB|GB|TB)))?(?:\s*\(([\d.]+\s*(?:B|KB|MB|GB|TB))\))?/gim;
  
  let match;
  while ((match = pathPattern.exec(text)) !== null) {
    const path = match[1].trim();
    const size = match[2] || match[3];
    
    // Filter out common false positives
    if (
      path.length > 3 &&
      !path.startsWith('//') &&
      !path.includes('http') &&
      !path.match(/^\/[a-z]$/i) // Single letter paths
    ) {
      files.push({
        path,
        size: size || undefined,
      });
    }
  }
  
  return files;
};

// Utility to group files by category
export const groupFilesByCategory = (files: FileInfo[]): { title: string; files: FileInfo[]; icon: React.ElementType }[] => {
  const groups: Record<string, FileInfo[]> = {};
  
  files.forEach(file => {
    const filename = getFilename(file.path);
    const typeInfo = getFileTypeInfo(filename);
    const category = file.category || typeInfo.type;
    
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(file);
  });
  
  const categoryConfig: Record<string, { title: string; icon: React.ElementType }> = {
    image: { title: 'Images', icon: Image },
    video: { title: 'Videos', icon: Video },
    audio: { title: 'Audio Files', icon: Music },
    document: { title: 'Documents', icon: FileText },
    code: { title: 'Code Files', icon: FileCode },
    archive: { title: 'Archives', icon: Archive },
    database: { title: 'Databases', icon: Database },
    file: { title: 'Other Files', icon: File },
  };
  
  return Object.entries(groups).map(([category, categoryFiles]) => ({
    title: categoryConfig[category]?.title || category,
    files: categoryFiles,
    icon: categoryConfig[category]?.icon || File,
  }));
};

export default FileOutputCard;
