"""Keep the optional YouTube key out of ordinary application settings."""

import sys

SERVICE = "VideoDownloadApp"
ACCOUNT = "youtube_api_key"


def _vault():
    # Select OS stores explicitly so an installed plaintext fallback is never used.
    if sys.platform == "win32":
        from keyring.backends.Windows import WinVaultKeyring
        return WinVaultKeyring()
    if sys.platform == "darwin":
        from keyring.backends.macOS import Keyring
        return Keyring()
    from keyring.backends.SecretService import Keyring
    return Keyring()


def store_api_key(settings, value):
    vault = _vault()
    if value:
        vault.set_password(SERVICE, ACCOUNT, value)
    elif vault.get_password(SERVICE, ACCOUNT) is not None:
        vault.delete_password(SERVICE, ACCOUNT)
    settings.remove(ACCOUNT)


def load_api_key(settings):
    legacy = settings.value(ACCOUNT, "", type=str)
    if legacy:
        store_api_key(settings, legacy)
        return legacy
    return _vault().get_password(SERVICE, ACCOUNT) or ""
