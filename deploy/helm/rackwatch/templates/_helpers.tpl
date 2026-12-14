{{- define "rackwatch.fullname" -}}
{{- printf "%s" .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "rackwatch.labels" -}}
app.kubernetes.io/name: rackwatch
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Values.image.tag | default .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version }}
environment: {{ .Values.environment }}
{{- end -}}

{{- define "rackwatch.selectorLabels" -}}
app.kubernetes.io/name: rackwatch
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end -}}
