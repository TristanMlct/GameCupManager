{{/* Nom court de la chart */}}
{{- define "gcm.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Nom complet des ressources */}}
{{- define "gcm.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{- define "gcm.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "gcm.labels" -}}
helm.sh/chart: {{ include "gcm.chart" . }}
{{ include "gcm.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{- define "gcm.selectorLabels" -}}
app.kubernetes.io/name: {{ include "gcm.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "gcm.image" -}}
{{- printf "%s:%s" .Values.image.repository (default .Chart.AppVersion .Values.image.tag) }}
{{- end }}

{{- define "gcm.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "gcm.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/* Secret d'accès au registry créé par la chart */}}
{{- define "gcm.registrySecretName" -}}
{{- default (printf "%s-registry" (include "gcm.fullname" .)) .Values.registryCredentials.name }}
{{- end }}

{{/* imagePullSecrets : ceux fournis + celui créé par la chart */}}
{{- define "gcm.imagePullSecrets" -}}
{{- $secrets := list }}
{{- range .Values.imagePullSecrets }}
{{- $secrets = append $secrets (dict "name" .name) }}
{{- end }}
{{- if .Values.registryCredentials.create }}
{{- $secrets = append $secrets (dict "name" (include "gcm.registrySecretName" .)) }}
{{- end }}
{{- with $secrets }}
imagePullSecrets:
  {{- toYaml . | nindent 2 }}
{{- end }}
{{- end }}

{{/* Secret applicatif (AUTH_SECRET, GITLAB_CLIENT_SECRET, ADMIN_PASSWORD) */}}
{{- define "gcm.appSecretName" -}}
{{- default (include "gcm.fullname" .) .Values.app.existingSecret }}
{{- end }}

{{/* PostgreSQL intégré */}}
{{- define "gcm.pg.fullname" -}}
{{- printf "%s-postgresql" (include "gcm.fullname" .) | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "gcm.pg.selectorLabels" -}}
{{ include "gcm.selectorLabels" . }}
app.kubernetes.io/component: postgresql
{{- end }}

{{- define "gcm.pg.secretName" -}}
{{- default (include "gcm.pg.fullname" .) .Values.postgresql.auth.existingSecret }}
{{- end }}

{{/* Secret contenant l'URL d'une base externe */}}
{{- define "gcm.externalDb.secretName" -}}
{{- default (printf "%s-db" (include "gcm.fullname" .)) .Values.externalDatabase.existingSecret }}
{{- end }}

{{/*
Variables d'environnement communes au conteneur applicatif et à l'initContainer
de migration.
*/}}
{{- define "gcm.env" -}}
- name: APP_URL
  value: {{ .Values.app.url | quote }}
- name: BEST_SESSIONS_COUNT
  value: {{ .Values.app.bestSessionsCount | quote }}
- name: ADMIN_USERNAMES
  value: {{ .Values.app.adminUsernames | quote }}
{{- with .Values.app.gitlab }}
{{- if .url }}
- name: GITLAB_URL
  value: {{ .url | quote }}
- name: GITLAB_CLIENT_ID
  value: {{ .clientId | quote }}
{{- end }}
{{- end }}
- name: AUTH_SECRET
  valueFrom:
    secretKeyRef:
      name: {{ include "gcm.appSecretName" . }}
      key: AUTH_SECRET
- name: GITLAB_CLIENT_SECRET
  valueFrom:
    secretKeyRef:
      name: {{ include "gcm.appSecretName" . }}
      key: GITLAB_CLIENT_SECRET
      optional: true
- name: ADMIN_PASSWORD
  valueFrom:
    secretKeyRef:
      name: {{ include "gcm.appSecretName" . }}
      key: ADMIN_PASSWORD
      optional: true
{{- if .Values.postgresql.enabled }}
- name: DB_PASSWORD
  valueFrom:
    secretKeyRef:
      name: {{ include "gcm.pg.secretName" . }}
      key: {{ .Values.postgresql.auth.secretKey }}
- name: DATABASE_URL
  value: {{ printf "postgresql://%s:$(DB_PASSWORD)@%s:5432/%s?schema=public" .Values.postgresql.auth.username (include "gcm.pg.fullname" .) .Values.postgresql.auth.database | quote }}
{{- else }}
- name: DATABASE_URL
  valueFrom:
    secretKeyRef:
      name: {{ include "gcm.externalDb.secretName" . }}
      key: {{ if .Values.externalDatabase.existingSecret }}{{ .Values.externalDatabase.existingSecretKey }}{{ else }}DATABASE_URL{{ end }}
{{- end }}
{{- if .Values.app.extraCA.configMap }}
- name: NODE_EXTRA_CA_CERTS
  value: /etc/gamecup/ca/{{ .Values.app.extraCA.key }}
{{- end }}
{{- with .Values.app.extraEnv }}
{{ toYaml . }}
{{- end }}
{{- end }}

{{/* Validation de la configuration */}}
{{- define "gcm.validate" -}}
{{- if and (not .Values.postgresql.enabled) (not .Values.externalDatabase.url) (not .Values.externalDatabase.existingSecret) }}
{{- fail "postgresql.enabled=false : renseigner externalDatabase.url ou externalDatabase.existingSecret" }}
{{- end }}
{{- if and .Values.app.gitlab.url (not .Values.app.gitlab.clientId) }}
{{- fail "app.gitlab.url est défini : app.gitlab.clientId est obligatoire" }}
{{- end }}
{{- if and .Values.registryCredentials.create (or (not .Values.registryCredentials.registry) (not .Values.registryCredentials.username) (not .Values.registryCredentials.password)) }}
{{- fail "registryCredentials.create=true : registry, username et password sont obligatoires" }}
{{- end }}
{{- if and .Values.app.gitlab.url (not .Values.app.adminUsernames) }}
{{- fail "app.gitlab.url est défini : app.adminUsernames doit lister au moins un administrateur" }}
{{- end }}
{{- end }}
