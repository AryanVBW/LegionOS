import { useEffect, useCallback, useRef } from 'react'

export function useClickThrough() {
  // Track ghost mode state - click-through only works in ghost mode
  // Default to false (Visible Mode)
  const ghostModeRef = useRef(false)
  
  // Fetch initial ghost mode state and listen for changes
  useEffect(() => {
    const fetchGhostMode = async () => {
      try {
        const result = await window.electronAPI.getGhostMode()
        if (result.success) {
          ghostModeRef.current = result.enabled
        }
      } catch (error) {
        console.warn('Failed to get ghost mode state:', error)
      }
    }
    fetchGhostMode()
    
    // Poll for ghost mode changes (since we don't have an event listener for it)
    const interval = setInterval(fetchGhostMode, 500)
    return () => clearInterval(interval)
  }, [])

  // Handle mouse enter on interactive elements (disable click-through)
  // Only applies in Ghost Mode
  const handleMouseEnter = useCallback(async (event: Event) => {
    // Only manage click-through in Ghost Mode
    if (!ghostModeRef.current) return
    
    const target = event.target as Element
    if (target && isInteractiveElement(target)) {
      try {
        await window.electronAPI.disableClickThrough()
      } catch (error) {
        console.warn('Failed to disable click-through:', error)
      }
    }
  }, [])

  // Handle mouse leave on interactive elements (enable click-through)
  // Only applies in Ghost Mode
  const handleMouseLeave = useCallback(async (event: Event) => {
    // Only manage click-through in Ghost Mode
    if (!ghostModeRef.current) return
    
    const target = event.target as Element
    if (target && isInteractiveElement(target)) {
      try {
        await window.electronAPI.enableClickThrough()
      } catch (error) {
        console.warn('Failed to enable click-through:', error)
      }
    }
  }, [])

  // Handle focus events for keyboard navigation
  // Only applies in Ghost Mode
  const handleFocus = useCallback(async (event: Event) => {
    // Only manage click-through in Ghost Mode
    if (!ghostModeRef.current) return
    
    const target = event.target as Element
    if (target && isInteractiveElement(target)) {
      try {
        await window.electronAPI.disableClickThrough()
      } catch (error) {
        console.warn('Failed to disable click-through on focus:', error)
      }
    }
  }, [])

  const handleBlur = useCallback(async (event: Event) => {
    // Only manage click-through in Ghost Mode
    if (!ghostModeRef.current) return
    
    const target = event.target as Element
    if (target && isInteractiveElement(target)) {
      try {
        await window.electronAPI.enableClickThrough()
      } catch (error) {
        console.warn('Failed to enable click-through on blur:', error)
      }
    }
  }, [])

  // Helper function to check if an element is interactive
  const isInteractiveElement = (element: Element): boolean => {
    const tagName = element.tagName.toLowerCase()
    const interactiveTags = ['button', 'input', 'textarea', 'select', 'a']
    
    if (interactiveTags.includes(tagName)) return true
    
    // Check for interactive attributes
    if (element.hasAttribute('tabindex') && element.getAttribute('tabindex') !== '-1') return true
    if (element.hasAttribute('role')) {
      const role = element.getAttribute('role')
      const interactiveRoles = ['button', 'link', 'checkbox', 'radio', 'textbox', 'slider', 'spinbutton', 'listbox', 'option', 'menuitem']
      if (role && interactiveRoles.includes(role)) return true
    }
    if (element.getAttribute('contenteditable') === 'true') return true
    
    return false
  }

  useEffect(() => {
    // Use event delegation for better performance and dynamic content support
    document.addEventListener('mouseenter', handleMouseEnter, true)
    document.addEventListener('mouseleave', handleMouseLeave, true)
    document.addEventListener('focus', handleFocus, true)
    document.addEventListener('blur', handleBlur, true)

    // Cleanup function
    return () => {
      document.removeEventListener('mouseenter', handleMouseEnter, true)
      document.removeEventListener('mouseleave', handleMouseLeave, true)
      document.removeEventListener('focus', handleFocus, true)
      document.removeEventListener('blur', handleBlur, true)
    }
  }, [handleMouseEnter, handleMouseLeave, handleFocus, handleBlur])

  // Return functions to manually control click-through (only works in Ghost Mode)
  return {
    enableClickThrough: async () => {
      // Only enable click-through in Ghost Mode
      if (!ghostModeRef.current) return
      try {
        await window.electronAPI.enableClickThrough()
      } catch (error) {
        console.warn('Failed to enable click-through:', error)
      }
    },
    disableClickThrough: async () => {
      // Only disable click-through in Ghost Mode (in Visible mode it's already disabled)
      if (!ghostModeRef.current) return
      try {
        await window.electronAPI.disableClickThrough()
      } catch (error) {
        console.warn('Failed to disable click-through:', error)
      }
    },
    // Expose ghost mode state for components that need it
    isGhostMode: () => ghostModeRef.current
  }
}