import React from "react"

interface ScreenshotQueueProps {
    isLoading: boolean
    screenshots: { id: string; preview: string }[]
    onDeleteScreenshot: (id: string) => void
}

const ScreenshotQueue: React.FC<ScreenshotQueueProps> = ({
    isLoading,
    screenshots,
    onDeleteScreenshot
}) => {
    if (screenshots.length === 0 && !isLoading) {
        return null
    }

    return (
        <div className="flex gap-1 flex-wrap p-1 mb-1 bg-black/50 rounded-lg border border-white/10 pointer-events-auto">
            {screenshots.map((screenshot) => (
                <div
                    key={screenshot.id}
                    className="relative group rounded overflow-hidden transition-all duration-base hover:shadow-lg"
                >
                    <img
                        src={screenshot.preview}
                        alt="Screenshot"
                        className="w-12 h-12 object-cover rounded"
                    />
                    <button
                        onClick={() => onDeleteScreenshot(screenshot.id)}
                        className="absolute top-0.5 right-0.5 bg-error/80 hover:bg-error text-white rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        aria-label="Delete screenshot"
                    >
                        <svg
                            className="w-2.5 h-2.5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                </div>
            ))}
            {isLoading && (
                <div className="w-12 h-12 bg-white/10 rounded flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
                </div>
            )}
        </div>
    )
}

export default ScreenshotQueue
