import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

const API_URL = 'https://jsonplaceholder.typicode.com'

const TaskDetails = ({ tasks, deleteTask }) => {
  const { id } = useParams()
  const navigate = useNavigate()

  // Look for the task in the shared tasks list first (covers locally-added
  // tasks, whose ids don't exist on the mock API server).
  const taskFromState = tasks.find((t) => String(t.id) === id)

  const [task, setTask] = useState(taskFromState || null)
  const [loading, setLoading] = useState(!taskFromState)
  const [error, setError] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchTask = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/todos/${id}`)
      if (!res.ok) throw new Error('Failed to fetch task')
      const data = await res.json()
      setTask(data)
    } catch (err) {
      setError(err.message || 'Something went wrong while loading this task')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (taskFromState) {
      // keep local task in sync if it changes in the shared list
      // (e.g. toggled complete from Home before navigating back here)
      setTask(taskFromState)
      setLoading(false)
    } else {
      fetchTask()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, taskFromState])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await deleteTask(task.id)
      navigate('/')
    } catch (err) {
      alert(err.message || 'Could not delete task')
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 text-center text-gray-500">
        Loading task...
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 text-center">
        <p className="text-red-700 mb-3">{error}</p>
        <button
          onClick={fetchTask}
          className="bg-red-600 text-white px-4 py-2 rounded-md text-sm hover:bg-red-700 transition-colors"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!task) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 text-center text-gray-500">
        Task not found.
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <button
        onClick={() => navigate('/')}
        className="text-sm text-indigo-600 hover:text-indigo-800 mb-4 inline-flex items-center gap-1"
      >
        ← Back
      </button>

      <div className="border border-gray-200 rounded-lg p-5">
        <h1 className="text-xl font-bold text-gray-800 mb-4">Task Details</h1>

        <div className="flex flex-col gap-3 text-sm sm:text-base">
          <div>
            <span className="font-semibold text-gray-600">Task ID: </span>
            <span className="text-gray-800">{task.id}</span>
          </div>
          <div>
            <span className="font-semibold text-gray-600">User ID: </span>
            <span className="text-gray-800">{task.userId}</span>
          </div>
          <div>
            <span className="font-semibold text-gray-600">Title: </span>
            <span className="text-gray-800">{task.title}</span>
          </div>
          <div>
            <span className="font-semibold text-gray-600">Status: </span>
            <span
              className={
                task.completed
                  ? 'text-green-600 font-medium'
                  : 'text-yellow-600 font-medium'
              }
            >
              {task.completed ? 'Completed' : 'Pending'}
            </span>
          </div>
          <div>
            <span className="font-semibold text-gray-600 block mb-1">Description: </span>
            <p className="text-gray-600">
              This is a placeholder description for task #{task.id}. JSONPlaceholder's
              API does not provide a real description field, so this text is generated
              locally for display purposes.
            </p>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={() => navigate('/')}
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded-md text-sm hover:bg-gray-50 transition-colors"
          >
            Back
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="bg-red-600 text-white px-4 py-2 rounded-md text-sm hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed transition-colors"
          >
            {deleting ? 'Deleting...' : 'Delete Task'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default TaskDetails