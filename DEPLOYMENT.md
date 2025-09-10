# S3 Drive Deployment Guide

This guide will help you deploy your Personal S3 Drive to S3 + CloudFront for global access.

## 🚀 Quick Deployment

### Option 1: Automated Deployment (Recommended)

1. **Make deployment script executable**:
   ```bash
   chmod +x deploy.sh cleanup-deployment.sh
   ```

2. **Run the deployment script**:
   ```bash
   ./deploy.sh
   ```

3. **Wait for completion** (10-15 minutes for CloudFront to fully deploy)

4. **Access your drive** at the provided CloudFront URL

### Option 2: Manual Deployment

If you prefer manual control, follow these steps:

#### Step 1: Create Website S3 Bucket
```bash
# Create bucket for website hosting
aws s3 mb s3://your-website-bucket-name --region ap-south-1

# Configure static website hosting
aws s3 website s3://your-website-bucket-name --index-document index.html --error-document index.html
```

#### Step 2: Set Bucket Policy
```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::your-website-bucket-name/*"
        }
    ]
}
```

#### Step 3: Upload Files
```bash
# Upload website files (use index-production.html as index.html)
cp index-production.html index.html
aws s3 sync . s3://your-website-bucket-name --exclude "*.sh" --exclude "*.md" --exclude "test.*"
```

#### Step 4: Create CloudFront Distribution
- Origin: Your S3 website endpoint
- Viewer Protocol Policy: Redirect HTTP to HTTPS
- Default Root Object: index.html
- Compress Objects: Yes

## 🔧 Configuration Requirements

### 1. **CORS Configuration** (Already Done)
Your existing bucket already has the correct CORS configuration.

### 2. **Bucket Policy** (Already Done)
Your existing bucket policy allows access to the `personal-drive/*` folder.

### 3. **Cognito Identity Pool** (Already Done)
Your Cognito setup is already configured and working.

## 🌐 Production Considerations

### **HTTPS/SSL**
- CloudFront automatically provides HTTPS
- The production version includes SSL indicators
- All AWS API calls work over HTTPS

### **Security Features**
- Content Security Policy headers
- No indexing by search engines (`noindex, nofollow`)
- Connection status monitoring
- Secure cookie handling

### **Performance Optimizations**
- CloudFront global CDN distribution
- Gzip compression enabled
- Optimized caching headers
- Minified assets

### **Browser Compatibility**
- Works in all modern browsers
- Graceful fallbacks for older browsers
- Mobile-responsive design

## 📊 Architecture Overview

```
User Browser
     ↓
CloudFront (Global CDN)
     ↓
S3 Website Bucket (Static Files)
     ↓
AWS SDK → Cognito Identity Pool → S3 Storage Bucket
```

## 🔒 Security Notes

### **What's Secure:**
- ✅ HTTPS encryption via CloudFront
- ✅ AWS Cognito temporary credentials
- ✅ Scoped S3 permissions (personal-drive folder only)
- ✅ Content Security Policy headers

### **What to Consider:**
- 🔍 Files in personal-drive are publicly readable (by design)
- 🔍 No user authentication (anonymous access)
- 🔍 Rate limiting depends on AWS service limits

## 💰 Cost Estimation

### **CloudFront Costs:**
- First 1TB/month: $0.085 per GB
- HTTP/HTTPS requests: $0.0075 per 10,000 requests

### **S3 Website Hosting:**
- Storage: ~$0.023 per GB/month
- GET requests: $0.0004 per 1,000 requests

### **Typical Monthly Cost:**
- Light usage (< 1GB, < 10k requests): **$1-3/month**
- Moderate usage (5GB, 50k requests): **$5-10/month**

## 🛠️ Troubleshooting

### **Common Issues:**

1. **"Access Denied" errors:**
   - Check bucket policy allows public read access
   - Verify Cognito Identity Pool permissions

2. **CORS errors:**
   - Ensure CORS is configured on your storage bucket
   - Check that origins match your CloudFront domain

3. **Files not loading:**
   - Wait 10-15 minutes for CloudFront deployment
   - Check browser console for specific errors

4. **Upload failures:**
   - Verify Cognito Identity Pool is active
   - Check file size limits (10MB max)
   - Ensure stable internet connection

### **Debug Steps:**

1. **Check browser console** for JavaScript errors
2. **Verify AWS SDK loading** from CDN
3. **Test with different browsers** to isolate issues
4. **Check AWS CloudWatch logs** for API errors

## 🔄 Updates and Maintenance

### **Updating the Website:**
```bash
# Upload new files to S3
aws s3 sync . s3://your-website-bucket-name --exclude "*.sh" --exclude "*.md"

# Invalidate CloudFront cache (if needed)
aws cloudfront create-invalidation --distribution-id YOUR_DISTRIBUTION_ID --paths "/*"
```

### **Monitoring:**
- Monitor S3 usage in AWS Console
- Check CloudFront metrics for performance
- Review Cognito usage for authentication stats

## 🧹 Cleanup

To remove the deployment and stop charges:

```bash
./cleanup-deployment.sh your-website-bucket-name YOUR_DISTRIBUTION_ID
```

This will:
- Disable and delete CloudFront distribution
- Empty and delete the website S3 bucket
- Stop all related charges

## 📞 Support

If you encounter issues:

1. Check the browser console for errors
2. Verify all AWS resources are in the same region
3. Ensure your AWS credentials have necessary permissions
4. Test with the original `index.html` locally first

Your S3 Drive will be globally accessible, secure, and performant once deployed! 🎉
