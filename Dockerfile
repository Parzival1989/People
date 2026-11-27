# --- Frontend ---
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# --- API ---
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY src/People.Api/People.Api.csproj src/People.Api/
RUN dotnet restore src/People.Api/People.Api.csproj
COPY src/ src/
RUN dotnet publish src/People.Api/People.Api.csproj -c Release -o /out --no-restore

# --- Runtime: the API serves the built frontend from wwwroot ---
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS run
WORKDIR /app
COPY --from=api /out ./
COPY --from=web /web/dist ./wwwroot
ENV ASPNETCORE_ENVIRONMENT=Production
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "People.Api.dll"]
