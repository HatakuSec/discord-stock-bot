{{- define "discord-stock-bot.name" -}}
{{- default .Chart.Name .Chart.Name -}}
{{- end -}}

{{- define "discord-stock-bot.fullname" -}}
{{- printf "%s-%s" .Release.Name (include "discord-stock-bot.name" .) -}}
{{- end -}}
