import { useI18n } from '../../i18n/I18nProvider';
import { SavedContacts } from '../SavedContacts';

/**
 * Settings → Contacts: manage the local address book the Schedule dialog
 * offers as tick-boxes. Storage and validation live in Rust
 * (`src-tauri/src/commands/contacts.rs`); this section is only the management
 * face of the shared `SavedContacts` component.
 */
export function ContactsSection() {
    const { t } = useI18n();
    return (
        <section class="space-y-4">
            <p class="text-sm text-vt-text-3">{t("settings.contacts.intro")}</p>
            <SavedContacts mode="manage" deliveryMethod="email" />
        </section>
    );
}
