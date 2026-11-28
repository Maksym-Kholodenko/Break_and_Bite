# Публикация Break & Bite — краткая инструкция

1. Создайте новый **пустой** репозиторий GitHub `break-and-bite` (без добавления README/.gitignore на GitHub).
2. Откройте **эту папку** в VS Code. В терминале выполните:

```powershell
npm install
npm run build
git init
git add .
git commit -m "Initial Break and Bite prototype"
git branch -M main
git remote add origin https://github.com/Maksym-Kholodenko/break-and-bite.git
git push -u origin main
```

Если Git сообщает, что репозиторий уже инициализирован или remote `origin` существует, не повторяйте соответствующие команды — проверьте `git status` и `git remote -v`.

3. На Render выберите `New` → `Static Site`, подключите репозиторий `break-and-bite`, поставьте Branch `main`, Build Command `npm install && npm run build`, Publish Directory `dist`.
4. После успешной публикации откройте Render URL и проверьте Home, Recipes, Planner и Buddy.
5. В `Project Links` впишите название `Break & Bite`, URL репозитория и **реальный полученный** URL на Render в свою строку Maksym.

Для первой версии видео Demo/Walkthrough можно добавить позже. Если репозиторий приватный, в таблице укажите `Yes` в Private Repo? и предоставьте ZIP кода, как требует преподаватель. Если проект ещё не готов к просмотру как финальный, не отмечайте Ready to Review.
