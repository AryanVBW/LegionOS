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
        <div className="flex gap-2 flex-wrap">
            {screenshots.map((screenshot) => (
                <div
                    key={screenshot.id}
                    className="relative group glass-panel rounded-lg overflow-hidden transition-all duration-base hover:shadow-lg"
                >
                    <img
                        src={screenshot.preview}
                        alt="Screenshot"
                        className="w-20 h-20 object-cover"
                    />
                    <button
                        onClick={() => onDeleteScreenshot(screenshot.id)}
                        className="absolute top-1 right-1 bg-error/80 hover:bg-error text-white rounded-md p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        aria-label="Delete screenshot"
                    >
                        <svg
                            className="w-3 h-3"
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
                <div className="w-20 h-20 glass-panel rounded-lg flex items-center justify-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent"></div>
                </div>
            )}
        </div>
    )
}

export default ScreenshotQueue
