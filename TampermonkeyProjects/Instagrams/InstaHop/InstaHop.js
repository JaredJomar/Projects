// ==UserScript==
// @name         InstaHop 
// @namespace    http://tampermonkey.net/
// @version      0.0.3
// @description  Switch Instagram accounts with improved UI + Account management (add, edit, delete)
// @author       JJJ
// @match        https://*.instagram.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=instagram.com
// @grant        none
// ==/UserScript==

; (() => {
    // Add CSS styles
    const addStyle = (css) => {
        const style = document.createElement("style")
        style.textContent = css
        document.head.append(style)
    }

    addStyle(`
          #instahop-ui {
              position: fixed;
              top: 70px;
              right: 20px;
              z-index: 9999;
          }
  
          #instahop-button {
              background-color: #0095f6;
              color: white;
              border: none;
              border-radius: 8px;
              padding: 8px 12px;
              font-weight: bold;
              cursor: pointer;
              display: flex;
              align-items: center;
              gap: 6px;
              box-shadow: 0 2px 5px rgba(0,0,0,0.1);
          }
  
          #instahop-dropdown {
              display: none;
              margin-top: 5px;
              background: white;
              border-radius: 8px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.2);
              padding: 5px 0;
              overflow: hidden;
          }
  
          .instahop-item {
              padding: 8px 15px;
              cursor: pointer;
              display: flex;
              align-items: center;
              gap: 8px;
          }
  
          .instahop-item:hover {
              background-color: #f9f9f9;
          }
  
          .instahop-separator {
              border-top: 1px solid #eee;
              margin: 5px 0;
          }
  
          .instahop-manage {
              padding: 8px 15px;
              cursor: pointer;
              color: #0095f6;
              font-weight: bold;
              display: flex;
              align-items: center;
              gap: 8px;
          }
  
          #instahop-modal {
              position: fixed;
              top: 10%;
              left: 50%;
              transform: translateX(-50%);
              width: 400px;
              background: white;
              border-radius: 12px;
              box-shadow: 0 4px 20px rgba(0,0,0,0.25);
              z-index: 10001;
              overflow: hidden;
          }
  
          #instahop-modal-header {
              padding: 16px 20px;
              border-bottom: 1px solid #eee;
              font-size: 18px;
              font-weight: 600;
          }
  
          #instahop-account-list {
              max-height: 300px;
              overflow-y: auto;
          }
  
          .instahop-account-item {
              padding: 12px 20px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              border-bottom: 1px solid #f0f0f0;
          }
  
          .instahop-account-item:hover {
              background-color: #f9f9f9;
          }
  
          .instahop-account-info {
              display: flex;
              align-items: center;
              gap: 10px;
          }
  
          .instahop-avatar {
              width: 36px;
              height: 36px;
              border-radius: 50%;
              background-color: #f0f0f0;
              display: flex;
              align-items: center;
              justify-content: center;
              color: #666;
              font-weight: bold;
          }
  
          .instahop-account-text {
              display: flex;
              flex-direction: column;
          }
  
          .instahop-account-name {
              font-weight: 600;
          }
  
          .instahop-account-username {
              font-size: 13px;
              color: #666;
          }
  
          .instahop-account-actions {
              display: flex;
              gap: 8px;
          }
  
          .instahop-btn-edit {
              background-color: #f0f0f0;
              border: none;
              border-radius: 4px;
              width: 30px;
              height: 30px;
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
          }
  
          .instahop-btn-edit:hover {
              background-color: #e0e0e0;
          }
  
          .instahop-btn-delete {
              background-color: #ffefef;
              color: #e41e3f;
              border: none;
              border-radius: 4px;
              width: 30px;
              height: 30px;
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
          }
  
          .instahop-btn-delete:hover {
              background-color: #ffd7d7;
          }
  
          #instahop-form {
              padding: 16px 20px;
              border-top: 1px solid #eee;
          }
  
          #instahop-form h4 {
              margin-top: 0;
              margin-bottom: 12px;
              font-size: 15px;
              font-weight: 600;
          }
  
          .instahop-input-group {
              position: relative;
              margin-bottom: 12px;
          }
  
          .instahop-input-icon {
              position: absolute;
              left: 10px;
              top: 50%;
              transform: translateY(-50%);
              color: #666;
          }
  
          .instahop-input {
              width: 100%;
              padding: 10px 10px 10px 35px;
              border: 1px solid #ddd;
              border-radius: 6px;
              font-size: 14px;
              box-sizing: border-box;
          }
  
          .instahop-input:focus {
              border-color: #0095f6;
              outline: none;
          }
  
          #instahop-modal-footer {
              padding: 16px 20px;
              display: flex;
              flex-direction: column;
              gap: 8px;
          }
  
          .instahop-btn-save {
              background-color: #0095f6;
              color: white;
              border: none;
              border-radius: 6px;
              padding: 10px;
              font-weight: bold;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 6px;
          }
  
          .instahop-btn-save:hover {
              background-color: #0085e0;
          }
  
          .instahop-btn-close {
              background-color: #f0f0f0;
              color: #333;
              border: none;
              border-radius: 6px;
              padding: 10px;
              font-weight: bold;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 6px;
          }
  
          .instahop-btn-close:hover {
              background-color: #e0e0e0;
          }
  
          #instahop-notice {
              position: fixed;
              bottom: 20px;
              right: 20px;
              background: #0095f6;
              color: white;
              padding: 10px 15px;
              border-radius: 8px;
              font-weight: bold;
              z-index: 10000;
              box-shadow: 0 2px 8px rgba(0,0,0,0.2);
              opacity: 0;
              transition: opacity 0.3s;
          }
      `)

    const accountsKey = "instahop_accounts"

    function readStored(storage, key) {
        try {
            return JSON.parse(storage.getItem(key))
        } catch {
            return null
        }
    }

    function loadAccounts() {
        const stored = readStored(localStorage, accountsKey)
        if (!Array.isArray(stored)) return []
        // Migrate legacy entries without retaining credentials or autofill flags.
        const names = stored.filter(entry => typeof entry?.username === "string" && entry.username.trim())
            .map(({ username, displayName }) => ({
                username,
                displayName: typeof displayName === "string" && displayName.trim() ? displayName : username,
            }))
        if (JSON.stringify(names) !== JSON.stringify(stored)) {
            localStorage.setItem(accountsKey, JSON.stringify(names))
        }
        return names
    }

    const accounts = loadAccounts()
    let editingIndex = -1

    function saveAccounts() {
        localStorage.setItem(accountsKey, JSON.stringify(accounts))
    }

    function showNotification(message) {
        const existing = document.querySelector("#instahop-notice")
        if (existing) existing.remove()

        const div = document.createElement("div")
        div.id = "instahop-notice"
        div.textContent = message
        document.body.appendChild(div)
        setTimeout(() => (div.style.opacity = 1), 10)
        setTimeout(() => {
            div.style.opacity = 0
            setTimeout(() => div.remove(), 300)
        }, 3000)
    }

    function getCurrentUsername() {
        const profile = document.querySelector('a[aria-label="Profile" i][href], a[aria-label="Perfil" i][href]')
        return profile?.getAttribute("href").match(/^\/([\w.]+)\/?$/)?.[1] ?? null
    }

    function findSwitchButton() {
        const buttons = document.querySelectorAll('div[role="button"][tabindex="0"]')

        for (const btn of buttons) {
            const text = btn.textContent?.trim().toLowerCase()
            if (text === "switch" || text === "cambiar") {
                return btn
            }
        }
        return null
    }

    const switchKey = "instahop_switch"
    const switchWindowMs = 30_000

    function pendingSwitch() {
        const attempt = readStored(sessionStorage, switchKey)
        if (typeof attempt?.username !== "string" || !Number.isFinite(attempt.started) ||
            !["home", "native", "blocked"].includes(attempt.phase)) return null
        return attempt
    }

    function isRecentSwitch(attempt) {
        return Date.now() - attempt.started < switchWindowMs
    }

    function clearRecoveredSwitch(attempt, path) {
        if (attempt?.phase !== "blocked" && attempt?.phase !== "native") return false

        const current = getCurrentUsername()?.toLowerCase()
        if (!current) return false
        if (attempt.phase === "native") {
            if (sessionNotice(path) || current !== attempt.username.toLowerCase()) return false
        } else if (path !== "/" || !accounts.some((account) => account.username.toLowerCase() === current) ||
            !findSwitchButton()) {
            return false
        }

        sessionStorage.removeItem(switchKey)
        return true
    }

    function recordSwitch(username, phase) {
        sessionStorage.setItem(switchKey, JSON.stringify({ username, phase, started: Date.now() }))
    }

    function sessionNotice(path) {
        if (/^\/accounts\/login(?:\/|$)/.test(path)) return "Instagram requires sign in before you can switch accounts."
        if (/^\/(?:challenge|checkpoint)(?:\/|$)/.test(path)) return "Verify your Instagram session before you can switch accounts."
        return null
    }

    function switchToAccount(username) {
        const account = accounts.find((acc) => acc.username.toLowerCase() === username.toLowerCase())
        if (!account) {
            showNotification(`Account ${username} not found in your accounts`)
            return
        }

        const path = window.location.pathname
        const notice = sessionNotice(path)
        let pending = pendingSwitch()
        if (clearRecoveredSwitch(pending, path)) pending = null
        if (pending?.phase === "blocked" || notice) {
            showNotification(notice || "Finish signing in to Instagram before you switch accounts.")
            return
        }
        if (pending && isRecentSwitch(pending)) {
            showNotification("An account switch is already in progress.")
            return
        }

        if (path === "/") {
            if (getCurrentUsername()?.toLowerCase() === username.toLowerCase()) {
                showNotification(`Already @${username}`)
                return
            }
            const switchButton = findSwitchButton()
            if (!switchButton) {
                showNotification("Switch button not found.")
                return
            }
            recordSwitch(username, "native")
            switchButton.click()
            showNotification(`Choose @${username} in Instagram’s account switcher.`)
        } else {
            recordSwitch(username, "home")
            window.location.href = "/"
        }
    }

    function createSVGIcon(path, viewBox = "0 0 24 24") {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
        svg.setAttribute("width", "16")
        svg.setAttribute("height", "16")
        svg.setAttribute("viewBox", viewBox)
        svg.setAttribute("fill", "none")
        svg.setAttribute("stroke", "currentColor")
        svg.setAttribute("stroke-width", "2")
        svg.setAttribute("stroke-linecap", "round")
        svg.setAttribute("stroke-linejoin", "round")

        const pathElement = document.createElementNS("http://www.w3.org/2000/svg", "path")
        pathElement.setAttribute("d", path)
        svg.appendChild(pathElement)

        return svg
    }

    function openAccountManager() {
        // Remove existing modal if any
        const existingModal = document.querySelector("#instahop-modal")
        if (existingModal) existingModal.remove()

        // Create modal container
        const modal = document.createElement("div")
        modal.id = "instahop-modal"

        // Create header
        const header = document.createElement("div")
        header.id = "instahop-modal-header"
        header.textContent = "Manage Accounts"
        modal.appendChild(header)

        // Create account list
        const accountList = document.createElement("div")
        accountList.id = "instahop-account-list"
        modal.appendChild(accountList)

        // Populate account list
        accounts.forEach((acc, index) => {
            const accountItem = document.createElement("div")
            accountItem.className = "instahop-account-item"

            // Account info
            const accountInfo = document.createElement("div")
            accountInfo.className = "instahop-account-info"

            const avatar = document.createElement("div")
            avatar.className = "instahop-avatar"
            avatar.textContent = acc.displayName.charAt(0).toUpperCase()
            accountInfo.appendChild(avatar)

            const accountText = document.createElement("div")
            accountText.className = "instahop-account-text"

            const accountName = document.createElement("div")
            accountName.className = "instahop-account-name"
            accountName.textContent = acc.displayName
            accountText.appendChild(accountName)

            const accountUsername = document.createElement("div")
            accountUsername.className = "instahop-account-username"
            accountUsername.textContent = `@${acc.username}`
            accountText.appendChild(accountUsername)

            accountInfo.appendChild(accountText)
            accountItem.appendChild(accountInfo)

            // Account actions
            const accountActions = document.createElement("div")
            accountActions.className = "instahop-account-actions"

            const editButton = document.createElement("button")
            editButton.className = "instahop-btn-edit"
            editButton.title = "Edit account"
            editButton.appendChild(
                createSVGIcon(
                    "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
                ),
            )
            editButton.onclick = () => {
                editingIndex = index
                document.getElementById("acc-username").value = acc.username
                document.getElementById("acc-display").value = acc.displayName
                document.getElementById("instahop-form-title").textContent = "Edit Account"
                document.getElementById("instahop-save-btn").textContent = "Update"
            }
            accountActions.appendChild(editButton)

            const deleteButton = document.createElement("button")
            deleteButton.className = "instahop-btn-delete"
            deleteButton.title = "Delete account"
            deleteButton.appendChild(
                createSVGIcon(
                    "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
                ),
            )
            deleteButton.onclick = () => {
                if (confirm(`Delete account @${acc.username}?`)) {
                    accounts.splice(index, 1)
                    saveAccounts()
                    openAccountManager() // Refresh the modal
                    showNotification("Account deleted")
                }
            }
            accountActions.appendChild(deleteButton)

            accountItem.appendChild(accountActions)
            accountList.appendChild(accountItem)
        })

        // Create form
        const form = document.createElement("div")
        form.id = "instahop-form"

        const formTitle = document.createElement("h4")
        formTitle.id = "instahop-form-title"
        formTitle.textContent = "Add New Account"
        form.appendChild(formTitle)

        // Username input
        const usernameGroup = document.createElement("div")
        usernameGroup.className = "instahop-input-group"

        const usernameIcon = document.createElement("div")
        usernameIcon.className = "instahop-input-icon"
        usernameIcon.appendChild(
            createSVGIcon("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"),
        )
        usernameGroup.appendChild(usernameIcon)

        const usernameInput = document.createElement("input")
        usernameInput.id = "acc-username"
        usernameInput.className = "instahop-input"
        usernameInput.placeholder = "Username"
        usernameGroup.appendChild(usernameInput)

        form.appendChild(usernameGroup)

        // Display name input
        const displayGroup = document.createElement("div")
        displayGroup.className = "instahop-input-group"

        const displayIcon = document.createElement("div")
        displayIcon.className = "instahop-input-icon"
        displayIcon.appendChild(
            createSVGIcon("M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"),
        )
        displayGroup.appendChild(displayIcon)

        const displayInput = document.createElement("input")
        displayInput.id = "acc-display"
        displayInput.className = "instahop-input"
        displayInput.placeholder = "Display Name"
        displayGroup.appendChild(displayInput)

        form.appendChild(displayGroup)

        modal.appendChild(form)

        // Create footer with buttons
        const footer = document.createElement("div")
        footer.id = "instahop-modal-footer"

        const saveButton = document.createElement("button")
        saveButton.id = "instahop-save-btn"
        saveButton.className = "instahop-btn-save"
        saveButton.textContent = "Save"
        saveButton.appendChild(
            createSVGIcon("M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z M17 21v-8H7v8 M7 3v5h8"),
        )
        saveButton.onclick = () => {
            const username = document.getElementById("acc-username").value.trim()
            const displayName = document.getElementById("acc-display").value.trim()

            if (!username) {
                alert("Username is required.")
                return
            }

            if (editingIndex >= 0) {
                // Update existing account
                accounts[editingIndex] = {
                    username,
                    displayName: displayName || username,
                }
                showNotification("Account updated")
            } else {
                // Add new account
                accounts.push({
                    username,
                    displayName: displayName || username,
                })
                showNotification("Account added")
            }

            saveAccounts()
            openAccountManager() // Refresh the modal
            editingIndex = -1 // Reset editing state
        }
        footer.appendChild(saveButton)

        const closeButton = document.createElement("button")
        closeButton.className = "instahop-btn-close"
        closeButton.textContent = "Close"
        closeButton.appendChild(createSVGIcon("M18 6L6 18M6 6l12 12"))
        closeButton.onclick = () => {
            modal.remove()
            editingIndex = -1 // Reset editing state
        }
        footer.appendChild(closeButton)

        modal.appendChild(footer)

        // Add modal to body
        document.body.appendChild(modal)
    }

    function createUI() {
        const existing = document.querySelector("#instahop-ui")
        if (existing) existing.remove()

        const container = document.createElement("div")
        container.id = "instahop-ui"

        const button = document.createElement("button")
        button.id = "instahop-button"
        button.innerHTML = "Switch Account"

        // Add icon to button
        button.prepend(
            createSVGIcon("M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"),
        )

        const dropdown = document.createElement("div")
        dropdown.id = "instahop-dropdown"

        button.onclick = () => {
            dropdown.style.display = dropdown.style.display === "block" ? "none" : "block"
            dropdown.innerHTML = ""

            // Add account items
            accounts.forEach((acc) => {
                const item = document.createElement("div")
                item.className = "instahop-item"

                const avatar = document.createElement("div")
                avatar.className = "instahop-avatar"
                avatar.style.width = "24px"
                avatar.style.height = "24px"
                avatar.style.fontSize = "12px"
                avatar.textContent = acc.displayName.charAt(0).toUpperCase()
                item.appendChild(avatar)

                const text = document.createElement("span")
                text.textContent = acc.displayName || acc.username
                item.appendChild(text)

                item.onclick = () => {
                    dropdown.style.display = "none"
                    switchToAccount(acc.username)
                }
                dropdown.appendChild(item)
            })

            // Add separator
            const separator = document.createElement("div")
            separator.className = "instahop-separator"
            dropdown.appendChild(separator)

            // Add manage button
            const manageItem = document.createElement("div")
            manageItem.className = "instahop-manage"
            manageItem.appendChild(
                createSVGIcon(
                    "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
                ),
            )
            const manageText = document.createElement("span")
            manageText.textContent = "Manage Accounts"
            manageItem.appendChild(manageText)

            manageItem.onclick = () => {
                dropdown.style.display = "none"
                openAccountManager()
            }
            dropdown.appendChild(manageItem)
        }

        container.appendChild(button)
        container.appendChild(dropdown)
        document.body.appendChild(container)
    }

    function resumeSwitch() {
        const attempt = pendingSwitch()
        if (!attempt) return

        const path = window.location.pathname
        const notice = sessionNotice(path)
        if (notice && (attempt.phase === "home" || attempt.phase === "native")) {
            recordSwitch(attempt.username, "blocked")
            const exists = accounts.some((acc) => acc.username.toLowerCase() === attempt.username.toLowerCase())
            showNotification(exists ? notice : `Account ${attempt.username} not found in your accounts`)
        } else if (clearRecoveredSwitch(attempt, path)) {
            return
        } else if (path === "/" && attempt.phase === "home" && isRecentSwitch(attempt)) {
            sessionStorage.removeItem(switchKey)
            switchToAccount(attempt.username)
        }
    }

    // Initialize
    function init() {
        createUI()
        resumeSwitch()
    }

    // Run on page load and when URL changes
    window.addEventListener("load", init)

    // Check for URL changes (Instagram is a SPA)
    let lastUrl = location.href
    new MutationObserver(() => {
        const url = location.href
        if (url !== lastUrl) {
            lastUrl = url
            init()
        } else {
            const attempt = pendingSwitch()
            if (attempt?.phase === "native") clearRecoveredSwitch(attempt, location.pathname)
        }
    }).observe(document, { subtree: true, childList: true, attributeFilter: ["href", "aria-label"] })

    // Initial run
    init()
})()