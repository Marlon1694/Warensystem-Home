/** Paketdatei für Home Assistant – ohne Datenbank, damit auch die Demo sie zeigen kann. */

export const HA_DEFAULTS = {
  push: true,
  push_time: '08:00',
  notify: 'notify.notify',
  freezer: false,
  freezer_sensor: 'sensor.gefrierfach_temperatur',
  freezer_limit: -15,
  voice: true,
};

export function buildPackage(origin, config) {
  const url = new URL(origin).origin;

  const sensor = (key, name, icon, unit) => `
      - name: "Vorrat ${name}"
        unique_id: warensystem_${key}
        icon: ${icon}
        unit_of_measurement: "${unit}"
        state_class: measurement
        value_template: "{{ value_json.${key} }}"`;

  const parts = [`# Warensystem Home für Home Assistant.
# Ablegen als /config/packages/warensystem.yaml und in der configuration.yaml
# einmalig eintragen (falls dort noch keine Pakete eingebunden sind):
#
#   homeassistant:
#     packages: !include_dir_named packages
#
# Danach Home Assistant neu starten.

rest:
  - resource: "${url}/api/ha/state"
    # Das Zertifikat ist selbst ausgestellt und Home Assistant nicht bekannt.
    verify_ssl: false
    scan_interval: 300
    timeout: 20
    sensor:${[
      sensor('expired', 'abgelaufen', 'mdi:alert', 'Posten'),
      sensor('expiring_soon', 'bald fällig', 'mdi:clock-alert-outline', 'Posten'),
      sensor('below_min_stock', 'nachkaufen', 'mdi:cart-arrow-down', 'Artikel'),
      sensor('shopping_open', 'Einkaufsliste', 'mdi:cart', 'Einträge'),
      sensor('products_in_stock', 'Artikel im Bestand', 'mdi:fridge', 'Artikel'),
    ].join('')}
      - name: "Vorrat Hinweis"
        unique_id: warensystem_hinweis
        icon: mdi:food-apple
        value_template: "{{ value_json.urgent }}"
        json_attributes:
          - push_text
          - recipe
          - freezer_text
          - expiring
          - shopping
`];

  if (config.voice) {
    parts.push(`
rest_command:
  warensystem_leer:
    url: "${url}/api/ha/leer"
    method: post
    verify_ssl: false
    content_type: "application/json"
    payload: "{{ {'name': name, 'alles': alles} | to_json }}"
  warensystem_frage:
    url: "${url}/api/ha/frage"
    method: post
    verify_ssl: false
    content_type: "application/json"
    payload: "{{ {'name': name} | to_json }}"
`);
  }

  const automations = [];
  if (config.push) {
    automations.push(`
  - id: warensystem_push
    alias: "Vorrat: läuft bald ab"
    triggers:
      - trigger: time
        at: "${config.push_time}:00"
    actions:
      - action: homeassistant.update_entity
        data:
          entity_id: sensor.vorrat_hinweis
      - delay: "00:00:10"
      - condition: numeric_state
        entity_id: sensor.vorrat_hinweis
        above: 0
      - action: ${config.notify}
        data:
          title: "Bald aufbrauchen"
          message: "{{ state_attr('sensor.vorrat_hinweis', 'push_text') }}"
          data:
            url: "${url}/bestand?filter=bald"`);
  }
  if (config.freezer) {
    automations.push(`
  - id: warensystem_gefrierfach
    alias: "Vorrat: Gefrierfach zu warm"
    triggers:
      - trigger: numeric_state
        entity_id: ${config.freezer_sensor}
        above: ${config.freezer_limit}
        for: "00:15:00"
    actions:
      - action: ${config.notify}
        data:
          title: "Gefrierfach zu warm"
          message: >-
            {{ states('${config.freezer_sensor}') }} °C seit 15 Minuten.
            {{ state_attr('sensor.vorrat_hinweis', 'freezer_text') }}
          data:
            url: "${url}/bestand"`);
  }
  if (config.voice) {
    const spoken = (id, alias, triggers, command, extra = '') => `
  - id: warensystem_${id}
    alias: "Vorrat: ${alias}"
    triggers:${triggers.map(([key, ...lines]) => `
      - trigger: conversation
        id: ${key}
        command:${lines.map((line) => `\n          - "${line}"`).join('')}`).join('')}
    actions:
      - action: rest_command.${command}
        data:
          name: "{{ trigger.slots.artikel }}"${extra}
        response_variable: antwort
        continue_on_error: true
      - set_conversation_response: >-
          {{ antwort.content.text if antwort is defined and antwort.content is mapping
             else 'Das Warensystem antwortet nicht.' }}`;
    automations.push(
      spoken('leer', 'per Sprache ausbuchen', [
        ['packung', '[die|der|das|den] {artikel} ist leer'],
        ['alles', '[die|der|das|den] {artikel} (ist|sind) (alle|aufgebraucht)', '[die] {artikel} sind leer'],
      ], 'warensystem_leer', `
          alles: "{{ trigger.id == 'alles' }}"`),
      spoken('frage', 'nach dem Bestand fragen', [
        ['frage', '(haben wir|ist|sind) noch {artikel} [da]', 'wie viel[e] {artikel} haben wir [noch]'],
      ], 'warensystem_frage'),
    );
  }
  if (automations.length > 0) parts.push(`\nautomation:${automations.join('\n')}\n`);
  return parts.join('');
}
