import { useEffect, useCallback } from 'react'

export function useClickThrough() {
  // Handle mouse enter on interactive elements (disable click-through)
  const handleMouseEnter = useCallback(async (event: Event) => {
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
  const handleMouseLeave = useCallback(async (event: Event) => {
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
  const handleFocus = useCallback(async (event: Event) => {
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

  // Return functions to manually control click-through
  return {
    enableClickThrough: async () => {
      try {
        await window.electronAPI.enableClickThrough()
      } catch (error) {
        console.warn('Failed to enable click-through:', error)
      }
    },
    disableClickThrough: async () => {
      try {
        await window.electronAPI.disableClickThrough()
      } catch (error) {
        console.warn('Failed to disable click-through:', error)
      }
    }
  }
}