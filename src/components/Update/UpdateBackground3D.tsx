import React, { useEffect } from 'react'

interface UpdateBackground3DProps {
  mode: 'checking' | 'available' | 'mandatory' | 'downloading' | 'ready' | 'error'
  progress?: number
}

const UpdateBackground3D: React.FC<UpdateBackground3DProps> = () => {
  useEffect(() => {
    const initUnicorn = () => {
      try {
        if (!(window as any).UnicornStudio) {
          (window as any).UnicornStudio = { isInitialized: false };
          const script = document.createElement("script");
          script.src = "bg.js";
          script.onload = function() {
            try {
              if (!(window as any).UnicornStudio.isInitialized) {
                (window as any).UnicornStudio.init();
                (window as any).UnicornStudio.isInitialized = true;
              }
            } catch (e) {
              console.error("Unicorn Studio init error:", e);
            }
          };
          script.onerror = (e) => console.error("Unicorn Studio script failed to load:", e);
          (document.head || document.body).appendChild(script);
        } else if (!(window as any).UnicornStudio.isInitialized) {
          (window as any).UnicornStudio.init();
          (window as any).UnicornStudio.isInitialized = true;
        }
      } catch (e) {
        console.error("Unicorn Studio setup error:", e);
      }
    };

    const timer = setTimeout(initUnicorn, 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div 
      data-us-project="GE8mpmmCRgK6XBF57jgF" 
      className="absolute w-full h-full left-0 top-0 -z-10 bg-black"
      style={{ opacity: 1 }} 
    />
  )
}

export default UpdateBackground3D
