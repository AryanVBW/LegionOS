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
        <div className="inline-flex gap-1.5 p-1.5 bg-black/75 backdrop-blur-xl rounded-lg border border-white/15 shadow-xl pointer-events-auto">
            {screenshots.map((screenshot) => (
                <div
                    key={screenshot.id}
                    className="relative group rounded-md overflow-hidden transition-all duration-200 hover:ring-2 hover:ring-blue-400/50"
                >
                    <img
                        src={screenshot.preview}
                        alt="Screenshot"
                        className="w-10 h-10 object-cover rounded-md"
                    />
                    <button
                        onClick={() => onDeleteScreenshot(screenshot.id)}
                        className="absolute top-0.5 right-0.5 bg-red-500/90 hover:bg-red-500 text-white rounded-sm p-0.5 opacity-0 group-hover:opacity-100 transition-all duration-150 shadow-sm"
                        aria-label="Delete screenshot"
                    >
                        <svg
                            className="w-2 h-2"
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
                <div className="w-10 h-10 bg-white/10 rounded-md flex items-center justify-center">
                    <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-blue-400 border-t-transparent"></div>
                </div>
            )}
        </div>
    )
}

export default ScreenshotQueue
