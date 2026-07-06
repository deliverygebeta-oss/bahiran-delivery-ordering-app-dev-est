# Coolify Deployment Guide

This guide explains how to deploy the Bahiran Delivery PWA on Coolify.

## Prerequisites

- Coolify instance running and accessible
- Docker installed (if testing locally)
- Git repository pushed to GitHub/GitLab

## Deployment Steps

### 1. Create New Project in Coolify

1. Log in to your Coolify dashboard
2. Click **"New Project"**
3. Enter project name: `bahiran-delivery-pwa`
4. Click **Create**

### 2. Add Docker Service

1. In the project, click **"New Service"**
2. Select **"Docker"** as the service type
3. Choose **"Docker Compose"** or **"Dockerfile"**

### 3. Configure Service

#### Option A: Using Dockerfile (Recommended)

1. **Source:**
   - Select **"Git"**
   - Repository URL: `https://github.com/yourusername/nativeShale_WZ_pwa_bahiran_2`
   - Branch: `main`
   - Base Directory: `.` (root)

2. **Build:**
   - Dockerfile: `./Dockerfile`
   - Build Context: `.`

3. **Ports:**
   - Container Port: `80`
   - Published Port: `80` (or your preferred port)

#### Option B: Using Docker Compose

1. **Source:**
   - Select **"Git"** 
   - Repository URL: `https://github.com/yourusername/nativeShale_WZ_pwa_bahiran_2`
   - Branch: `main`

2. **Docker Compose File:** `./docker-compose.yml`

### 4. Environment Variables (if needed)

Add any environment variables your app needs in Coolify's environment section:

```
NODE_ENV=production
```

### 5. Domain Configuration

1. Go to **"Domains"** tab
2. Click **"Add Domain"**
3. Enter your domain (e.g., `delivery.yourdomain.com`)
4. Enable HTTPS (recommended)

### 6. Deploy

1. Click **"Deploy"** button
2. Monitor the deployment logs
3. Once deployed, access your app at the configured domain

## Local Testing

### Build Docker Image

```bash
docker build -t bahiran-delivery-pwa .
```

### Run Container

```bash
docker run -p 3000:80 bahiran-delivery-pwa
```

Access at: `http://localhost:3000`

### Using Docker Compose

```bash
docker-compose up
```

Access at: `http://localhost:3000`

## Troubleshooting

### Build Fails

- Check that all dependencies are listed in `package.json`
- Verify Node version compatibility (using Node 20)
- Check for any build scripts issues

### Application Not Accessible

- Verify port mapping is correct
- Check firewall rules
- Review Coolify service logs

### Health Check Failing

- Ensure the application responds to HTTP requests on port 80
- Check nginx configuration in `nginx.conf`

## File Structure

```
├── Dockerfile           # Multi-stage build configuration
├── docker-compose.yml   # Local development compose file
├── nginx.conf          # Nginx server configuration
├── .dockerignore        # Files to exclude from Docker build
└── src/                # Application source code
```

## Performance Optimization

### Build Optimization

- The Dockerfile uses a multi-stage build to minimize final image size
- Only production dependencies are included in the final image
- Alpine-based images are used for smaller footprint

### Runtime Optimization

- Nginx serves static assets efficiently
- Gzip compression enabled for text-based assets
- Browser caching configured with appropriate headers

## Security Considerations

- Health check endpoint at `/health` is access-log-free
- Security headers configured in nginx.conf
- No debug mode in production
- Environment variables not exposed in final image

## Next Steps

1. Push your repository if not already done
2. In Coolify, configure auto-deployment from Git webhooks
3. Set up SSL/TLS certificate
4. Configure backup policies if needed
5. Set up monitoring and alerting

For more Coolify documentation, visit: https://coolify.io/docs
