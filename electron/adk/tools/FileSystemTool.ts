// electron/adk/tools/FileSystemTool.ts
// ADK Tool wrapper for the FileSystemManager
// Provides safe, validated file system operations through ADK's tool interface

import { z } from 'zod';
import { ToolContext } from '@google/adk';
import type { AdkToolDefinition } from '../AdkAdapter';

// ============================================================================
// Input Schemas
// ============================================================================

const FileSystemToolInputSchema = z.object({
    operation: z.enum(['read', 'write', 'list', 'info', 'exists', 'mkdir', 'move', 'copy']).describe('The file system operation to perform'),
    path: z.string().describe('Absolute path for the operation'),
    content: z.string().optional().describe('Content to write (for write operation)'),
    destination: z.string().optional().describe('Destination path (for move/copy operations)'),
    recursive: z.boolean().optional().describe('Whether to create directories recursively (for mkdir)'),
    backup: z.boolean().optional().describe('Create backup before overwriting (for write)'),
    showHidden: z.boolean().optional().describe('Show hidden files (for list)'),
});

type FileSystemToolInput = z.infer<typeof FileSystemToolInputSchema>;

// ============================================================================
// Dynamic Import Helper
// ============================================================================

async function getFileSystemManager() {
    const module = await import('../../system-agent/FileSystemManager');
    return module.getFileSystemManager();
}

// ============================================================================
// Tool Definition
// ============================================================================

export const FileSystemToolDefinition: AdkToolDefinition<typeof FileSystemToolInputSchema> = {
    name: 'file_system',
    description: `Perform file system operations safely.
Supported operations:
- read: Read file contents
- write: Write content to a file (requires 'content' parameter)
- list: List directory contents (returns files and directories)
- info: Get detailed file/directory information (size, type, permissions, dates)
- exists: Check if a path exists
- mkdir: Create a directory (use 'recursive' for nested directories)
- move: Move/rename a file or directory (requires 'destination' parameter)
- copy: Copy a file or directory (requires 'destination' parameter)

All paths must be absolute. Operations are sandboxed to prevent access to sensitive system files.`,
    inputSchema: FileSystemToolInputSchema,

    execute: async (input: FileSystemToolInput, context: ToolContext) => {
        try {
            const fsManager = await getFileSystemManager();

            switch (input.operation) {
                case 'read': {
                    const content = await fsManager.readFile(input.path);
                    return {
                        success: true,
                        operation: 'read',
                        path: input.path,
                        content,
                        size: content.length,
                    };
                }

                case 'write': {
                    if (!input.content) {
                        return { success: false, error: 'Content is required for write operation' };
                    }
                    const success = await fsManager.writeFile(input.path, input.content, {
                        backup: input.backup,
                    });
                    return {
                        success,
                        operation: 'write',
                        path: input.path,
                        bytesWritten: input.content.length,
                    };
                }

                case 'list': {
                    const contents = await fsManager.listDirectory(input.path, {
                        showHidden: input.showHidden,
                    });
                    return {
                        success: true,
                        operation: 'list',
                        path: input.path,
                        files: contents.files.map((f: any) => ({ name: f.name, size: f.size, isDirectory: f.isDirectory })),
                        directories: contents.directories.map((d: any) => ({ name: d.name })),
                        totalItems: contents.totalItems,
                        totalSize: contents.totalSize,
                    };
                }

                case 'info': {
                    const info = await fsManager.getFileInfo(input.path);
                    return {
                        success: true,
                        operation: 'info',
                        path: input.path,
                        name: info.name,
                        size: info.size,
                        isDirectory: info.isDirectory,
                        isFile: info.isFile,
                        created: info.created,
                        modified: info.modified,
                        permissions: info.permissions,
                    };
                }

                case 'exists': {
                    const exists = await fsManager.exists(input.path);
                    return {
                        success: true,
                        operation: 'exists',
                        path: input.path,
                        exists,
                    };
                }

                case 'mkdir': {
                    const success = await fsManager.createDirectory(input.path, {
                        recursive: input.recursive,
                    });
                    return {
                        success,
                        operation: 'mkdir',
                        path: input.path,
                    };
                }

                case 'move': {
                    if (!input.destination) {
                        return { success: false, error: 'Destination is required for move operation' };
                    }
                    const success = await fsManager.move(input.path, input.destination);
                    return {
                        success,
                        operation: 'move',
                        source: input.path,
                        destination: input.destination,
                    };
                }

                case 'copy': {
                    if (!input.destination) {
                        return { success: false, error: 'Destination is required for copy operation' };
                    }
                    const success = await fsManager.copy(input.path, input.destination);
                    return {
                        success,
                        operation: 'copy',
                        source: input.path,
                        destination: input.destination,
                    };
                }

                default:
                    return {
                        success: false,
                        error: 'Unknown operation',
                    };
            }
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    },
};

export default FileSystemToolDefinition;
