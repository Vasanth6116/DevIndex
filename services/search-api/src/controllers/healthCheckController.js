export default function healthCheck(req, res) {
    res.status(200).json({
        status: "OK",
        message: "Health check passed."
    });
}